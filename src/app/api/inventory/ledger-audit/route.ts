import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Stock ledger audit failed.' }, { status });
}
function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// balance_after is a posting-time snapshot, so reconstruct in insertion order,
// not transaction-date order. Backdated documents are reported separately.
async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('inventory', 'view');
    const p = req.nextUrl.searchParams;
    const productId = (p.get('productId') || '').trim() || null;
    const warehouseId = (p.get('warehouseId') || '').trim() || null;
    const from = (p.get('from') || '').trim();
    const to = (p.get('to') || '').trim();
    if ((from && !validDate(from)) || (to && !validDate(to))) throw new Error('Audit dates must be valid YYYY-MM-DD dates.');
    if (from && to && from > to) throw new Error('From date cannot be after To date.');

    const result = await pool.query(`
      WITH ordered AS (
        SELECT sl.id, sl.tx_date, sl.created_at, sl.product_id, p.product_code, p.product_name,
          sl.warehouse_id, w.code AS warehouse_code, w.name AS warehouse_name,
          sl.movement_type, sl.qty_change, sl.is_damaged, sl.balance_after,
          sl.source_type, sl.source_id, sl.remarks,
          SUM(sl.qty_change) OVER (
            PARTITION BY sl.product_id, sl.warehouse_id, sl.is_damaged
            ORDER BY sl.created_at ASC, sl.id ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
          ) AS expected_balance,
          MAX(sl.tx_date) OVER (
            PARTITION BY sl.product_id, sl.warehouse_id, sl.is_damaged
            ORDER BY sl.created_at ASC, sl.id ASC
            ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
          ) AS prior_max_tx_date,
          COUNT(*) OVER (PARTITION BY sl.product_id, sl.warehouse_id, sl.is_damaged) AS movement_count
        FROM stock_ledger sl
        JOIN products p ON p.id=sl.product_id
        JOIN warehouses w ON w.id=sl.warehouse_id
        WHERE ($1::uuid IS NULL OR sl.product_id=$1)
          AND ($2::uuid IS NULL OR sl.warehouse_id=$2)
      ), checked AS (
        SELECT *, ROUND((expected_balance-COALESCE(balance_after,0))::numeric,4) AS balance_difference,
          (prior_max_tx_date IS NOT NULL AND tx_date < prior_max_tx_date) AS is_backdated
        FROM ordered
      )
      SELECT id,tx_date,created_at,product_id,product_code,product_name,warehouse_id,warehouse_code,warehouse_name,
        movement_type,qty_change,is_damaged,balance_after,ROUND(expected_balance::numeric,4) AS expected_balance,
        balance_difference,is_backdated,prior_max_tx_date,movement_count,source_type,source_id,remarks
      FROM checked
      WHERE ($3::date IS NULL OR tx_date >= $3::date)
        AND ($4::date IS NULL OR tx_date <= $4::date)
      ORDER BY product_name,warehouse_name,is_damaged,created_at,id
      LIMIT 5000`, [productId,warehouseId,from || null,to || null]);

    const rows = result.rows.map((r: any) => ({
      ...r,
      qty_change: Number(r.qty_change),
      balance_after: r.balance_after === null ? null : Number(r.balance_after),
      expected_balance: Number(r.expected_balance),
      balance_difference: Number(r.balance_difference),
      movement_count: Number(r.movement_count),
      status: Math.abs(Number(r.balance_difference)) > 0.0001 ? 'BALANCE_MISMATCH' : r.is_backdated ? 'BACKDATED_MOVEMENT' : 'OK',
    }));
    const mismatches = rows.filter((r: any) => r.status === 'BALANCE_MISMATCH').length;
    const backdated = rows.filter((r: any) => r.is_backdated).length;
    return NextResponse.json({
      audit: rows,
      summary: {
        rowsReturned: rows.length,
        mismatchCount: mismatches,
        backdatedCount: backdated,
        okCount: rows.filter((r: any) => r.status === 'OK').length,
        limit: 5000,
        truncated: rows.length === 5000,
        balanceBasis: 'Posting order (created_at, id); transaction dates are separately checked for backdated entries.',
      },
    });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
