import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME, roleHasPermission, type ErpRole } from "@/lib/auth";
import { getDbPool } from "@/lib/db";

export const runtime = "nodejs";
const viewRoles: readonly ErpRole[] = ["SuperAdmin", "Admin", "Accounts", "Purchase Manager"];

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  try {
    const claims = await verifySessionToken(token);
    if (!roleHasPermission(claims.role, viewRoles)) return NextResponse.json({ error: "Permission denied." }, { status: 403 });
  } catch { return NextResponse.json({ error: "Invalid or expired session." }, { status: 401 }); }

  const from = request.nextUrl.searchParams.get("dateOpen");
  const to = request.nextUrl.searchParams.get("dateClosed");
  const q = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100) ?? "";
  if ((from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) || (to && !/^\d{4}-\d{2}-\d{2}$/.test(to))) {
    return NextResponse.json({ error: "Dates must use YYYY-MM-DD format." }, { status: 400 });
  }
  try {
    const result = await getDbPool().query(
      `SELECT p.id, p.purchase_number, p.purchase_date, p.purchase_type, v.vendor_code, v.vendor_name,
              p.gross_amount, p.manual_discount, p.net_amount, p.paid_amount, p.credited_amount,
              p.payment_type, p.status, p.remarks
       FROM purchase_invoices p JOIN vendors v ON v.id = p.vendor_id
       WHERE ($1::date IS NULL OR p.purchase_date >= $1::date)
         AND ($2::date IS NULL OR p.purchase_date <= $2::date)
         AND ($3 = '' OR p.purchase_number ILIKE $4 OR v.vendor_name ILIKE $4 OR v.vendor_code ILIKE $4)
       ORDER BY p.purchase_date DESC, p.created_at DESC LIMIT 500`,
      [from || null, to || null, q, `%${q}%`],
    );
    return NextResponse.json({ purchases: result.rows });
  } catch (error) {
    console.error("Purchase list failed:", error);
    return NextResponse.json({ error: "Purchase service unavailable." }, { status: 503 });
  }
}
