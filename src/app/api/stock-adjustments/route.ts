import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME, roleHasPermission, type ErpRole } from "@/lib/auth";
import { getDbPool } from "@/lib/db";
import { randomUUID } from "node:crypto";
import type { PoolClient } from "pg";

export const runtime = "nodejs";
const allowed: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts", "Warehouse"];

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let claims;
  try { claims = await verifySessionToken(token); } catch { return NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }); }
  if (!roleHasPermission(claims.role, allowed)) return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  try {
    const result = await getDbPool().query(`SELECT a.id,a.adjustment_number,a.adjustment_date,a.adjustment_type,a.quantity,a.unit_cost,a.reason,
      p.product_code,p.product_name,w.code warehouse_code,w.name warehouse_name
      FROM stock_adjustments a JOIN products p ON p.id=a.product_id JOIN warehouses w ON w.id=a.warehouse_id
      ORDER BY a.created_at DESC LIMIT 300`);
    return NextResponse.json({ adjustments: result.rows }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) { console.error("Stock adjustments GET", error); return NextResponse.json({ error: "Could not load adjustments." }, { status: 503 }); }
}

export async function POST(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  let claims;
  try { claims = await verifySessionToken(token); } catch { return NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }); }
  if (!roleHasPermission(claims.role, allowed)) return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  let body: { productId?: string; warehouseId?: string; adjustmentType?: string; quantity?: number; adjustmentDate?: string; reason?: string };
  try {
    const rawBody = await request.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16_384) return NextResponse.json({ error: "Request body is too large." }, { status: 413 });
    body = JSON.parse(rawBody);
  } catch { return NextResponse.json({ error: "Invalid JSON or request body." }, { status: 400 }); }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "JSON body must be an object." }, { status: 400 });
  const { productId, warehouseId, adjustmentType, adjustmentDate, reason } = body;
  const quantity = typeof body.quantity === "number" ? body.quantity : Number.NaN;
  const parsedDate = typeof adjustmentDate === "string" && adjustmentDate ? new Date(adjustmentDate + "T00:00:00.000Z") : null;
  const validDate = typeof adjustmentDate === "string" && !!parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === adjustmentDate;
  const validReason = typeof reason === "string" && !!reason.trim() && reason.trim().length <= 5000;
  const validUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  if (typeof productId !== "string" || typeof warehouseId !== "string" || !validUuid(productId) || !validUuid(warehouseId) || typeof adjustmentType !== "string" || !["IN", "OUT"].includes(adjustmentType) || !Number.isFinite(quantity) || quantity <= 0 || quantity > 1000000000 ||
      !validDate || !validReason) {
    return NextResponse.json({ error: "Provide item, warehouse, IN/OUT, valid date, positive quantity and reason." }, { status: 400 });
  }
  let client: PoolClient;
  try { client = await getDbPool().connect(); }
  catch (error) { console.error("Stock adjustment DB connection", error); return NextResponse.json({ error: "Database is temporarily unavailable." }, { status: 503 }); }
  try {
    await client.query("BEGIN");
    const product = await client.query("SELECT avg_cost_rate FROM products WHERE id=$1 FOR SHARE", [productId]);
    if (!product.rowCount) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Item not found." }, { status: 404 }); }
    const warehouse = await client.query("SELECT id FROM warehouses WHERE id=$1 FOR SHARE", [warehouseId]);
    if (!warehouse.rowCount) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Warehouse not found." }, { status: 404 }); }
    await client.query("INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable,qty_damaged) VALUES($1,$2,0,0) ON CONFLICT(product_id,warehouse_id) DO NOTHING", [productId, warehouseId]);
    const stock = await client.query("SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2 FOR UPDATE", [productId, warehouseId]);
    const before = Number(stock.rows[0].qty_saleable); const after = adjustmentType === "IN" ? before + quantity : before - quantity;
    if (!Number.isFinite(before) || !Number.isFinite(after)) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Stock balance is invalid; adjustment cannot be applied." }, { status: 409 }); }
    if (after < 0) { await client.query("ROLLBACK"); return NextResponse.json({ error: "OUT quantity exceeds available saleable stock." }, { status: 409 }); }
    const id = randomUUID();
    const adjustmentNumber = "ADJ-" + adjustmentDate.replaceAll("-", "") + "-" + id.slice(0,8).toUpperCase();
    const unitCost = Number(product.rows[0].avg_cost_rate ?? 0);
    if (!Number.isFinite(unitCost) || unitCost < 0) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Item average cost is invalid; adjustment cannot be applied." }, { status: 409 }); }
    const totalCost = Number((quantity * unitCost).toFixed(2));
    if (!Number.isFinite(totalCost)) { await client.query("ROLLBACK"); return NextResponse.json({ error: "Adjustment total cost is invalid; adjustment cannot be applied." }, { status: 409 }); }
    await client.query("INSERT INTO stock_adjustments(id,adjustment_number,adjustment_date,warehouse_id,product_id,adjustment_type,quantity,unit_cost,reason,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [id, adjustmentNumber, adjustmentDate, warehouseId, productId, adjustmentType, quantity, unitCost, reason.trim(), claims.userId]);
    await client.query("UPDATE warehouse_stock SET qty_saleable=$3 WHERE product_id=$1 AND warehouse_id=$2", [productId, warehouseId, after]);
    await client.query("INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by) VALUES($1,$2,$3,$4,$5,FALSE,$6,$7,$8,'STOCK_ADJUSTMENT',$9,$10,$11)",
      [adjustmentDate, productId, warehouseId, adjustmentType === "IN" ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT", adjustmentType === "IN" ? quantity : -quantity, unitCost, totalCost, after, id, reason.trim(), claims.userId]);
    await client.query("COMMIT");
    return NextResponse.json({ id, adjustmentNumber, balanceAfter: after }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) { try { await client.query("ROLLBACK"); } catch (rollbackError) { console.error("Stock adjustment rollback", rollbackError); } console.error("Stock adjustment POST", error); return NextResponse.json({ error: "Adjustment failed; stock was not changed." }, { status: 503 }); }
  finally { client.release(); }
}
