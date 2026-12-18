import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Opening stock audit failed.' }, { status });
}

// Read-only audit. Opening stock rows are checked against their own quantity/cost
// fields and against the posting history for the same product and warehouse.
async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('inventory', 'view');
    const p = req.nextUrl.searchParams;
    const productId = (p.get('productId') || '').trim() || null;
    const warehouseId = (p.get('warehouseId') || '').trim() || null;
    const from = (p.get('from') || '').trim();
    const to = (p.get('to') || '').trim();
    if ((from && !validDate(from)) || (to && !validDate(to)) || (from && to && from > to)) {
      throw new Error('Enter a valid opening-stock audit date range (YYYY-MM-DD).');
    }

    const result = await pool.query(`
      WITH opening AS (
        SELECT sl.id,sl.tx_date,sl.created_at,sl.product_id,p.product_code,p.product_name,
          sl.warehouse_id,w.code AS warehouse_code,w.name AS warehouse_name,
          sl.movement_type,sl.qty_change,sl.is_damaged,sl.unit_cost,sl.total_cost,
          sl.balance_after,sl.source_type,sl.source_id,sl.remarks,
          COUNT(*) OVER (PARTITION BY sl.product_id,sl.warehouse_id) AS opening_count,
          SUM(sl.qty_change) OVER (PARTITION BY sl.product_id,sl.warehouse_id) AS total_opening_qty,
          MIN(sl.created_at) OVER (PARTITION BY sl.product_id,sl.warehouse_id) AS first_opening_at,
          EXISTS (
            SELECT 1 FROM stock_ledger prior
            WHERE prior.product_id=sl.product_id AND prior.warehouse_id=sl.warehouse_id
              AND prior.movement_type<>'OPENING_STOCK'
              AND (prior.created_at<sl.created_at OR (prior.created_at=sl.created_at AND prior.id<sl.id))
          ) AS operational_movement_before_opening,
          ROUND((COALESCE(sl.qty_change,0)*COALESCE(sl.unit_cost,0))::numeric,2) AS expected_total_cost
        FROM stock_ledger sl
        JOIN products p ON p.id=sl.product_id
        JOIN warehouses w ON w.id=sl.warehouse_id
        WHERE sl.movement_type='OPENING_STOCK'
          AND ($1::uuid IS NULL OR sl.product_id=$1)
          AND ($2::uuid IS NULL OR sl.warehouse_id=$2)
      ), checked AS (
        SELECT *,
          (qty_change<=0) AS invalid_quantity,
          (is_damaged=TRUE) AS unexpected_damaged_class,
          (source_type IS DISTINCT FROM 'OPENING_STOCK') AS source_type_mismatch,
          (ABS(COALESCE(total_cost,0)-expected_total_cost)>0.01) AS cost_total_mismatch,
          (opening_count>1) AS multiple_opening_entries
        FROM opening
      )
      SELECT * FROM checked
      WHERE ($3::date IS NULL OR tx_date >= $3::date)
        AND ($4::date IS NULL OR tx_date <= $4::date)
      ORDER BY product_name,warehouse_name,created_at,id
      LIMIT 5000
    `, [productId,warehouseId,from || null,to || null]);

    const rows = result.rows.map((r: any) => {
      const flags: string[] = [];
      if (r.invalid_quantity) flags.push('NON_POSITIVE_OPENING_QUANTITY');
      if (r.unexpected_damaged_class) flags.push('UNEXPECTED_DAMAGED_CLASS');
      if (r.source_type_mismatch) flags.push('SOURCE_TYPE_MISMATCH');
      if (r.cost_total_mismatch) flags.push('COST_TOTAL_MISMATCH');
      if (r.operational_movement_before_opening) flags.push('OPENING_POSTED_AFTER_OPERATIONAL_MOVEMENT');
      if (r.multiple_opening_entries) flags.push('MULTIPLE_OPENING_ENTRIES_REVIEW');
      return {
        ...r,
        qty_change: Number(r.qty_change), unit_cost: Number(r.unit_cost || 0),
        total_cost: Number(r.total_cost || 0), balance_after: r.balance_after === null ? null : Number(r.balance_after),
        total_opening_qty: Number(r.total_opening_qty), opening_count: Number(r.opening_count),
        expected_total_cost: Number(r.expected_total_cost), flags,
        status: flags.length ? 'REVIEW' : 'OK',
      };
    });
    const flagged = rows.filter((r: any) => r.flags.length > 0);
    const counts: Record<string, number> = {};
    for (const row of rows) for (const flag of row.flags) counts[flag] = (counts[flag] || 0) + 1;
    return NextResponse.json({
      audit: rows,
      summary: {
        openingRowsReturned: rows.length,
        reviewRows: flagged.length,
        okRows: rows.length - flagged.length,
        flagCounts: counts,
        limit: 5000,
        truncated: rows.length === 5000,
        readOnly: true,
      },
      note: 'Multiple opening entries and late-posted opening entries are review warnings, not automatic proof of an error. No stock, ledger, or accounting records are changed.',
    });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
