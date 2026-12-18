import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function errorResponse(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Balance Sheet request failed.' }, { status });
}
function validDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('balance-sheet', 'view');
    const asOf = req.nextUrl.searchParams.get('asOf');
    if (!validDate(asOf)) throw new Error('Enter a valid Balance Sheet date.');
    const result = await pool.query(`
      WITH balances AS (
        SELECT a.id,a.code,a.name,a.account_type,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.debit ELSE 0 END),0)::numeric AS debit,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.credit ELSE 0 END),0)::numeric AS credit
        FROM chart_of_accounts a
        LEFT JOIN journal_lines jl ON jl.gl_account_id=a.id
        LEFT JOIN journal_entries je ON je.id=jl.journal_id AND je.status='POSTED' AND je.entry_date <= $1::date
        WHERE a.account_type IN ('ASSET','LIABILITY','EQUITY')
          AND (a.is_active OR EXISTS (
            SELECT 1 FROM journal_lines historical_jl
            JOIN journal_entries historical_je ON historical_je.id=historical_jl.journal_id
            WHERE historical_jl.gl_account_id=a.id AND historical_je.status='POSTED'
              AND historical_je.entry_date <= $1::date
          ))
        GROUP BY a.id,a.code,a.name,a.account_type
      ), income AS (
        SELECT COALESCE(SUM(CASE WHEN a.account_type='REVENUE' THEN jl.credit-jl.debit
                                 WHEN a.account_type='EXPENSE' THEN jl.debit-jl.credit ELSE 0 END),0)::numeric AS retained_earnings
        FROM journal_lines jl
        JOIN journal_entries je ON je.id=jl.journal_id AND je.status='POSTED' AND je.entry_date <= $1::date
        JOIN chart_of_accounts a ON a.id=jl.gl_account_id
        WHERE a.account_type IN ('REVENUE','EXPENSE')
      )
      SELECT b.id,b.code,b.name,b.account_type,b.debit,b.credit,
        CASE WHEN b.account_type='ASSET' THEN b.debit-b.credit
             ELSE b.credit-b.debit END::numeric(15,2) AS balance,
        0::numeric(15,2) AS is_retained_earnings
      FROM balances b
      UNION ALL
      SELECT NULL::integer,'RETAINED-EARNINGS','Current Period Earnings','EQUITY',0::numeric,0::numeric,
             i.retained_earnings::numeric(15,2),1::numeric(15,2)
      FROM income i
      ORDER BY account_type,code`, [asOf]);
    const rows = result.rows.map((r: any) => ({ ...r, debit: Number(r.debit), credit: Number(r.credit), balance: Number(r.balance), is_retained_earnings: Boolean(Number(r.is_retained_earnings)) }));
    const groups = {
      assets: rows.filter((r: any) => r.account_type === 'ASSET'),
      liabilities: rows.filter((r: any) => r.account_type === 'LIABILITY'),
      equity: rows.filter((r: any) => r.account_type === 'EQUITY')
    };
    const sum = (items: any[]) => Number(items.reduce((total, row) => total + row.balance, 0).toFixed(2));
    const totals = { assets: sum(groups.assets), liabilities: sum(groups.liabilities), equity: sum(groups.equity) };
    const liabilitiesAndEquity = Number((totals.liabilities + totals.equity).toFixed(2));
    const difference = Number((totals.assets - liabilitiesAndEquity).toFixed(2));
    return NextResponse.json({ asOf, groups, totals, liabilitiesAndEquity, difference, balanced: Math.abs(difference) < 0.01 });
  } catch (error) { return errorResponse(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
