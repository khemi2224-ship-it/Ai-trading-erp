import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Stock operation failed.' }, { status });
}
function validDate(value: unknown) {
  const s = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
function money(value: number) {
  return Number((value + Number.EPSILON).toFixed(2));
}
function hasAtMostDecimals(value: number, places: number) {
  return Number.isFinite(value) && Math.abs(value * (10 ** places) - Math.round(value * (10 ** places))) < 1e-7;
}

async function GETImpl() {
  try {
    await requirePermission('stock-operations', 'view');
    const [products, warehouses, transfers, adjustments] = await Promise.all([
      pool.query(`SELECT id,product_code,product_name,avg_cost_rate FROM products WHERE is_active=TRUE ORDER BY product_name`),
      pool.query(`SELECT id,code,name FROM warehouses WHERE is_active=TRUE ORDER BY name`),
      pool.query(`SELECT t.id,t.transfer_number,t.transfer_date,f.name AS from_name,to_wh.name AS to_name,t.remarks FROM stock_transfers t JOIN warehouses f ON f.id=t.from_warehouse_id JOIN warehouses to_wh ON to_wh.id=t.to_warehouse_id ORDER BY t.created_at DESC LIMIT 30`),
      pool.query(`SELECT a.id,a.adjustment_number,a.adjustment_date,a.adjustment_type,a.quantity,a.reason,p.product_code,p.product_name,w.name AS warehouse_name FROM stock_adjustments a JOIN products p ON p.id=a.product_id JOIN warehouses w ON w.id=a.warehouse_id ORDER BY a.created_at DESC LIMIT 30`),
    ]);
    return NextResponse.json({ products: products.rows, warehouses: warehouses.rows, transfers: transfers.rows, adjustments: adjustments.rows });
  } catch (e) { return fail(e); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('stock-operations', 'create');
    const body = await req.json();
    const action = String(body.action || '');
    const txDate = String(body.txDate || '');
    if (!validDate(txDate)) throw new Error('Valid transaction date is required.');

    if (action === 'transfer') {
      const fromId = String(body.fromWarehouseId || ''), toId = String(body.toWarehouseId || '');
      const items = Array.isArray(body.items) ? body.items : [];
      if (!fromId || !toId || fromId === toId) throw new Error('Select two different warehouses.');
      if (!items.length) throw new Error('Add at least one product to transfer.');
      const normalized = items.map((x: any) => ({ productId: String(x.productId || ''), quantity: Number(x.quantity) }));
      if (normalized.some((x: any) => !x.productId || !Number.isFinite(x.quantity) || x.quantity <= 0 || !hasAtMostDecimals(x.quantity, 4))) throw new Error('Every transfer line needs a product and a positive quantity with no more than 4 decimal places.');
      const combined = new Map<string, number>();
      for (const x of normalized) {
        const total = (combined.get(x.productId) || 0) + x.quantity;
        if (!hasAtMostDecimals(total, 4)) throw new Error('Combined transfer quantity cannot exceed 4 decimal places.');
        combined.set(x.productId, total);
      }
      const result = await withTransaction(async client => {
        const wh = await client.query(`SELECT id FROM warehouses WHERE id=ANY($1::uuid[]) AND is_active=TRUE`, [[fromId, toId]]);
        if (wh.rowCount !== 2) throw new Error('Both warehouses must be active.');
        const seq = await client.query(`UPDATE document_sequences SET last_number=last_number+1 WHERE doc_type='STOCK_TRANSFER' RETURNING prefix,last_number`);
        if (!seq.rowCount) throw new Error('Stock transfer document sequence is not configured.');
        const transferNumber = `${seq.rows[0].prefix}${String(seq.rows[0].last_number).padStart(8,'0')}`;
        const header = await client.query(`INSERT INTO stock_transfers(transfer_number,transfer_date,from_warehouse_id,to_warehouse_id,remarks,created_by) VALUES($1,$2,$3,$4,$5,$6) RETURNING id,transfer_number`, [transferNumber, txDate, fromId, toId, body.remarks || null, user.userId]);
        const transferId = header.rows[0].id;
        for (const [productId, quantity] of [...combined.entries()].sort(([a], [b]) => a.localeCompare(b))) {
          // Lock the product row before reading average cost. Purchases/opening stock
          // update this same row, so transfer valuation must use a serialized cost snapshot.
          const product = await client.query(`SELECT avg_cost_rate FROM products WHERE id=$1 AND is_active=TRUE FOR UPDATE`, [productId]);
          if (!product.rowCount) throw new Error('A selected product is not active.');
          const cost = Number(product.rows[0].avg_cost_rate || 0);
          const transferValue = money(quantity * cost);
          await client.query(`INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable) VALUES($1,$2,0) ON CONFLICT(product_id,warehouse_id) DO NOTHING`, [productId, fromId]);
          const sourceStock = await client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2 FOR UPDATE`, [productId, fromId]);
          if (!sourceStock.rowCount || Number(sourceStock.rows[0].qty_saleable) < quantity) throw new Error(`Insufficient saleable stock for product ${productId}.`);
          await client.query(`UPDATE warehouse_stock SET qty_saleable=qty_saleable-$3 WHERE product_id=$1 AND warehouse_id=$2`, [productId, fromId, quantity]);
          await client.query(`INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable) VALUES($1,$2,$3) ON CONFLICT(product_id,warehouse_id) DO UPDATE SET qty_saleable=warehouse_stock.qty_saleable+EXCLUDED.qty_saleable`, [productId, toId, quantity]);
          await client.query(`INSERT INTO stock_transfer_items(transfer_id,product_id,quantity,unit_cost) VALUES($1,$2,$3,$4)`, [transferId, productId, quantity, cost]);
          const [fromBal, toBal] = await Promise.all([
            client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2`, [productId, fromId]),
            client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2`, [productId, toId]),
          ]);
          await client.query(`INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by) VALUES($1,$2,$3,'TRANSFER_OUT',$4,FALSE,$5,$6,$7,'STOCK_TRANSFER',$8,$9,$10),($1,$2,$11,'TRANSFER_IN',$12,FALSE,$5,$6,$13,'STOCK_TRANSFER',$8,$9,$10)`, [txDate, productId, fromId, -quantity, cost, transferValue, fromBal.rows[0].qty_saleable, transferId, body.remarks || 'Warehouse transfer', user.userId, toId, quantity, toBal.rows[0].qty_saleable]);
        }
        return header.rows[0];
      });
      return NextResponse.json({ transfer: result }, { status: 201 });
    }

    if (action === 'adjustment') {
      const productId = String(body.productId || ''), warehouseId = String(body.warehouseId || '');
      const type = String(body.adjustmentType || '');
      const quantity = Number(body.quantity), unitCostInput = Number(body.unitCost || 0);
      const reason = String(body.reason || '').trim();
      if (!productId || !warehouseId || !['IN','OUT'].includes(type) || !Number.isFinite(quantity) || quantity <= 0 || !hasAtMostDecimals(quantity, 4) || !Number.isFinite(unitCostInput) || unitCostInput < 0 || !hasAtMostDecimals(unitCostInput, 4) || !reason) throw new Error('Product, warehouse, adjustment type, quantity (maximum 4 decimal places), cost (maximum 4 decimal places) and reason are required.');
      const result = await withTransaction(async client => {
        // Serialize adjustment valuation with purchases and opening-stock average-cost updates.
        const p = await client.query(`SELECT avg_cost_rate FROM products WHERE id=$1 AND is_active=TRUE FOR UPDATE`, [productId]);
        const w = await client.query(`SELECT id FROM warehouses WHERE id=$1 AND is_active=TRUE`, [warehouseId]);
        if (!p.rowCount || !w.rowCount) throw new Error('Active product and warehouse are required.');
        const oldAverageCost = Number(p.rows[0].avg_cost_rate || 0);
        const cost = unitCostInput || oldAverageCost;
        const adjustmentValue = money(quantity * cost);
        // An IN adjustment adds inventory at its recorded cost. Recalculate the
        // global weighted average across all warehouses so later sales/returns
        // do not continue using a stale product cost.
        const globalStock = type === 'IN'
          ? await client.query(`SELECT COALESCE(SUM(qty_saleable + qty_damaged),0) AS total_qty FROM warehouse_stock WHERE product_id=$1`, [productId])
          : null;
        const oldGlobalQty = globalStock ? Number(globalStock.rows[0].total_qty) : 0;
        const newAverageCost = type === 'IN'
          ? Number(((oldGlobalQty * oldAverageCost + quantity * cost) / (oldGlobalQty + quantity)).toFixed(4))
          : oldAverageCost;
        await client.query(`INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable) VALUES($1,$2,0) ON CONFLICT(product_id,warehouse_id) DO NOTHING`, [productId, warehouseId]);
        const current = await client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2 FOR UPDATE`, [productId, warehouseId]);
        const before = current.rowCount ? Number(current.rows[0].qty_saleable) : 0;
        if (type === 'OUT' && before < quantity) throw new Error('Adjustment OUT cannot exceed available saleable stock.');
        const after = type === 'IN' ? before + quantity : before - quantity;
        await client.query(`INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable) VALUES($1,$2,$3) ON CONFLICT(product_id,warehouse_id) DO UPDATE SET qty_saleable=EXCLUDED.qty_saleable`, [productId, warehouseId, after]);
        const seq = await client.query(`UPDATE document_sequences SET last_number=last_number+1 WHERE doc_type='STOCK_ADJUSTMENT' RETURNING prefix,last_number`);
        if (!seq.rowCount) throw new Error('Stock adjustment document sequence is not configured.');
        const adjustmentNumber = `${seq.rows[0].prefix}${String(seq.rows[0].last_number).padStart(8,'0')}`;
        const header = await client.query(`INSERT INTO stock_adjustments(adjustment_number,adjustment_date,warehouse_id,product_id,adjustment_type,quantity,unit_cost,reason,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,adjustment_number`, [adjustmentNumber, txDate, warehouseId, productId, type, quantity, cost, reason, user.userId]);
        const sourceId = header.rows[0].id;
        await client.query(`INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by) VALUES($1,$2,$3,$4,$5,FALSE,$6,$7,$8,'STOCK_ADJUSTMENT',$9,$10,$11)`, [txDate, productId, warehouseId, type === 'IN' ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT', type === 'IN' ? quantity : -quantity, cost, adjustmentValue, after, sourceId, reason, user.userId]);
        if (type === 'IN') await client.query(`UPDATE products SET avg_cost_rate=$2,updated_at=NOW() WHERE id=$1`, [productId,newAverageCost]);
        return { ...header.rows[0], balance: after, averageCost: type === 'IN' ? newAverageCost : oldAverageCost };
      });
      return NextResponse.json({ adjustment: result }, { status: 201 });
    }
    throw new Error('Unknown stock operation.');
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
