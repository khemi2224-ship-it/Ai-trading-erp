import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

const validDate = (v: string | null) => {
  if (!v) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
};

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('inventory', 'view');
    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');
    const productId = req.nextUrl.searchParams.get('productId') || null;
    const warehouseId = req.nextUrl.searchParams.get('warehouseId') || null;
    if (!validDate(from) || !validDate(to) || (from && to && from > to)) {
      return NextResponse.json({ error: 'Enter a valid reconciliation date range.' }, { status: 400 });
    }
    // Compare lifetime balances; date range is an investigation/activity filter only.
    const result = await pool.query(`
      WITH ledger AS (
        SELECT product_id, warehouse_id,
          COALESCE(SUM(qty_change) FILTER (WHERE is_damaged=FALSE),0) AS ledger_saleable,
          COALESCE(SUM(qty_change) FILTER (WHERE is_damaged=TRUE),0) AS ledger_damaged,
          COUNT(*)::int AS ledger_rows,
          COUNT(*) FILTER (WHERE ($1::date IS NULL OR tx_date >= $1::date) AND ($2::date IS NULL OR tx_date <= $2::date))::int AS period_rows,
          COALESCE(SUM(total_cost) FILTER (WHERE ($1::date IS NULL OR tx_date >= $1::date) AND ($2::date IS NULL OR tx_date <= $2::date)),0) AS period_movement_value
        FROM stock_ledger GROUP BY product_id, warehouse_id
      ), keys AS (
        SELECT product_id,warehouse_id FROM ledger
        UNION SELECT product_id,warehouse_id FROM warehouse_stock
      )
      SELECT p.id AS product_id,p.product_code,p.product_name,w.id AS warehouse_id,w.name AS warehouse_name,
        COALESCE(ws.qty_saleable,0)::numeric(15,4) AS current_saleable,
        COALESCE(ws.qty_damaged,0)::numeric(15,4) AS current_damaged,
        COALESCE(l.ledger_saleable,0)::numeric(15,4) AS ledger_saleable,
        COALESCE(l.ledger_damaged,0)::numeric(15,4) AS ledger_damaged,
        (COALESCE(ws.qty_saleable,0)-COALESCE(l.ledger_saleable,0))::numeric(15,4) AS saleable_difference,
        (COALESCE(ws.qty_damaged,0)-COALESCE(l.ledger_damaged,0))::numeric(15,4) AS damaged_difference,
        ROUND((COALESCE(ws.qty_saleable,0)-COALESCE(l.ledger_saleable,0))*p.avg_cost_rate,2) AS saleable_value_difference,
        ROUND((COALESCE(ws.qty_damaged,0)-COALESCE(l.ledger_damaged,0))*p.avg_cost_rate,2) AS damaged_value_difference,
        COALESCE(l.ledger_rows,0)::int AS ledger_rows,COALESCE(l.period_rows,0)::int AS period_rows,
        COALESCE(l.period_movement_value,0)::numeric(15,2) AS period_movement_value,p.avg_cost_rate,
        (ABS(COALESCE(ws.qty_saleable,0)-COALESCE(l.ledger_saleable,0))<0.00005
          AND ABS(COALESCE(ws.qty_damaged,0)-COALESCE(l.ledger_damaged,0))<0.00005) AS is_reconciled
      FROM keys k JOIN products p ON p.id=k.product_id JOIN warehouses w ON w.id=k.warehouse_id
      LEFT JOIN warehouse_stock ws ON ws.product_id=k.product_id AND ws.warehouse_id=k.warehouse_id
      LEFT JOIN ledger l ON l.product_id=k.product_id AND l.warehouse_id=k.warehouse_id
      WHERE ($3::uuid IS NULL OR p.id=$3::uuid) AND ($4::uuid IS NULL OR w.id=$4::uuid)
      ORDER BY p.product_name,w.name
    `, [from,to,productId,warehouseId]);
    const summary = result.rows.reduce((s: any, r: any) => {
      s.combinations += 1; s.ledgerRows += Number(r.ledger_rows); s.periodRows += Number(r.period_rows);
      if (r.is_reconciled) s.reconciled += 1;
      else { s.exceptions += 1; s.saleableDifference += Number(r.saleable_difference); s.damagedDifference += Number(r.damaged_difference); }
      return s;
    }, { combinations: 0, ledgerRows: 0, periodRows: 0, reconciled: 0, exceptions: 0, saleableDifference: 0, damagedDifference: 0 });
    summary.saleableDifference = Number(summary.saleableDifference.toFixed(4));
    summary.damagedDifference = Number(summary.damagedDifference.toFixed(4));
    return NextResponse.json({ from, to, summary, rows: result.rows });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Unable to reconcile inventory ledger.' }, { status });
  }
}

export const GET = withRequestDatabaseMode(GETImpl);
