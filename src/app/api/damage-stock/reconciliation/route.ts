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
    await requirePermission('stock-operations', 'view');
    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');
    if (!validDate(from) || !validDate(to) || (from && to && from > to)) {
      return NextResponse.json({ error: 'Enter a valid reconciliation date range.' }, { status: 400 });
    }
    const result = await pool.query(`
      SELECT d.id,d.damage_number,d.damage_date,d.damage_reason,d.total_amount,d.status,
             w.name AS warehouse_name,j.entry_number AS journal_number,j.status AS journal_status,
             COALESCE(i.item_count,0)::int AS item_count,
             COALESCE(l.ledger_count,0)::int AS ledger_count,
             COALESCE(i.item_amount,0)::numeric(15,2) AS item_amount,
             COALESCE(l.ledger_amount,0)::numeric(15,2) AS ledger_amount,
             COALESCE(a.expense_debit,0)::numeric(15,2) AS expense_debit,
             COALESCE(a.asset_credit,0)::numeric(15,2) AS asset_credit,
             (d.status='POSTED'
              AND ((d.total_amount=0 AND j.id IS NULL) OR (d.total_amount>0 AND j.id IS NOT NULL AND j.status='POSTED'))
              AND COALESCE(i.item_count,0)=COALESCE(l.ledger_count,0)
              AND ABS(d.total_amount-COALESCE(i.item_amount,0))<0.005
              AND ABS(d.total_amount-COALESCE(l.ledger_amount,0))<0.005
              AND ABS(d.total_amount-COALESCE(a.expense_debit,0))<0.005
              AND ABS(d.total_amount-COALESCE(a.asset_credit,0))<0.005) AS is_reconciled
      FROM damage_stock_entries d
      JOIN warehouses w ON w.id=d.warehouse_id
      LEFT JOIN journal_entries j ON j.id=d.journal_id AND j.source_type='DAMAGE_STOCK' AND j.source_id=d.id
      LEFT JOIN LATERAL (SELECT COUNT(*) item_count,COALESCE(SUM(amount),0) item_amount FROM damage_stock_items WHERE damage_entry_id=d.id) i ON TRUE
      LEFT JOIN LATERAL (SELECT COUNT(*) ledger_count,COALESCE(SUM(total_cost),0) ledger_amount FROM stock_ledger WHERE source_type='DAMAGE_STOCK' AND source_id=d.id AND movement_type='DAMAGE_OUT' AND is_damaged=TRUE) l ON TRUE
      LEFT JOIN LATERAL (SELECT COALESCE(SUM(CASE WHEN c.code='5100' THEN jl.debit ELSE 0 END),0) expense_debit,
                                COALESCE(SUM(CASE WHEN c.code='1210' THEN jl.credit ELSE 0 END),0) asset_credit
                         FROM journal_lines jl JOIN chart_of_accounts c ON c.id=jl.gl_account_id
                         WHERE jl.journal_id=j.id) a ON TRUE
      WHERE ($1::date IS NULL OR d.damage_date >= $1::date)
        AND ($2::date IS NULL OR d.damage_date <= $2::date)
      ORDER BY d.damage_date DESC,d.damage_number DESC`, [from, to]);
    const rows = result.rows;
    const summary = rows.reduce((s: any, r: any) => {
      s.entries += 1;
      s.totalWriteOff = Number((s.totalWriteOff + Number(r.total_amount)).toFixed(2));
      if (r.is_reconciled) s.reconciled += 1; else s.exceptions += 1;
      return s;
    }, { entries: 0, reconciled: 0, exceptions: 0, totalWriteOff: 0 });
    return NextResponse.json({ from, to, summary, entries: rows });
  } catch (e) {
    const status = e instanceof AuthError ? e.status : 400;
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Unable to reconcile damage write-offs.' }, { status });
  }
}

export const GET = withRequestDatabaseMode(GETImpl);
