import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function errorResponse(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Trial Balance request failed.' }, { status });
}
function validDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('trial-balance', 'view');
    const asOf = req.nextUrl.searchParams.get('asOf');
    if (!validDate(asOf)) throw new Error('Enter a valid Trial Balance date.');
    const result = await pool.query(`
      WITH balances AS (
        SELECT a.id,a.code,a.name,a.account_type,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.debit ELSE 0 END),0)::numeric AS total_debit,
          COALESCE(SUM(CASE WHEN je.id IS NOT NULL THEN jl.credit ELSE 0 END),0)::numeric AS total_credit
        FROM chart_of_accounts a
        LEFT JOIN journal_lines jl ON jl.gl_account_id=a.id
        LEFT JOIN journal_entries je ON je.id=jl.journal_id AND je.status='POSTED' AND je.entry_date <= $1::date
        WHERE (a.is_active OR EXISTS (
          SELECT 1 FROM journal_lines historical_jl
          JOIN journal_entries historical_je ON historical_je.id=historical_jl.journal_id
          WHERE historical_jl.gl_account_id=a.id AND historical_je.status='POSTED'
            AND historical_je.entry_date <= $1::date
        ))
        GROUP BY a.id,a.code,a.name,a.account_type
      )
      SELECT id,code,name,account_type,total_debit,total_credit,
        GREATEST(total_debit-total_credit,0)::numeric AS debit_balance,
        GREATEST(total_credit-total_debit,0)::numeric AS credit_balance
      FROM balances ORDER BY code`, [asOf]);
    const rows = result.rows.map((r: any) => ({ ...r,
      total_debit: Number(r.total_debit), total_credit: Number(r.total_credit),
      debit_balance: Number(r.debit_balance), credit_balance: Number(r.credit_balance)
    }));
    const totals = rows.reduce((a: any, r: any) => ({
      debit: a.debit + r.debit_balance,
      credit: a.credit + r.credit_balance
    }), { debit: 0, credit: 0 });
    // Independently inspect each posted voucher. A balanced net Trial Balance can
    // otherwise hide offsetting errors in individual source vouchers.
    const voucherCheck = await pool.query(`
      WITH voucher_totals AS (
        SELECT je.id, je.entry_number, je.entry_date, je.source_type,
          COALESCE(SUM(jl.debit),0)::numeric AS debit,
          COALESCE(SUM(jl.credit),0)::numeric AS credit
        FROM journal_entries je
        LEFT JOIN journal_lines jl ON jl.journal_id=je.id
        WHERE je.status='POSTED' AND je.entry_date <= $1::date
        GROUP BY je.id,je.entry_number,je.entry_date,je.source_type
        HAVING ABS(COALESCE(SUM(jl.debit),0)-COALESCE(SUM(jl.credit),0)) >= 0.01
      )
      SELECT voucher_totals.*, COUNT(*) OVER()::int AS total_count
      FROM voucher_totals
      ORDER BY entry_date,entry_number
      LIMIT 100`, [asOf]);
    const unbalancedVoucherCount = voucherCheck.rows.length
      ? Number(voucherCheck.rows[0].total_count) : 0;
    const unbalancedVouchers = voucherCheck.rows.map((v: any) => ({
      id: v.id, entry_number: v.entry_number, entry_date: v.entry_date,
      source_type: v.source_type, debit: Number(v.debit), credit: Number(v.credit),
      difference: Number((Number(v.debit)-Number(v.credit)).toFixed(2))
    }));
    const difference = Number((totals.debit-totals.credit).toFixed(2));
    return NextResponse.json({ asOf, rows, totals, difference,
      balanced: Math.abs(difference) < 0.01 && unbalancedVoucherCount === 0,
      unbalancedVouchers, unbalancedVoucherCount, unbalancedVoucherRowsReturned: unbalancedVouchers.length });
  } catch (error) { return errorResponse(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
