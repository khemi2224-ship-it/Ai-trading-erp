import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function dateValue(value: string | null, field: string) {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${field} must use YYYY-MM-DD.`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw new Error(`${field} must be a real calendar date.`);
  return value;
}
const inflow = new Set(['CASH_RECEIPT', 'BANK_RECEIPT', 'BANK_TRANSFER_IN']);
const outflow = new Set(['CASH_PAYMENT', 'BANK_PAYMENT', 'BANK_TRANSFER_OUT']);

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('cash-book', 'view');
    const from = dateValue(req.nextUrl.searchParams.get('from'), 'From date');
    const to = dateValue(req.nextUrl.searchParams.get('to'), 'To date');
    const accountId = req.nextUrl.searchParams.get('accountId');
    if (from && to && from > to) throw new Error('From date cannot be later than To date.');
    const params = [accountId || null, from, to];
    const accounts = await pool.query(
      `SELECT id, account_name, account_type, opening_balance, current_balance
       FROM cash_bank_accounts WHERE is_active=TRUE AND ($1::uuid IS NULL OR id=$1::uuid)
       ORDER BY account_type, account_name`, [params[0]]
    );
    if (accountId && !accounts.rowCount) throw new Error('Selected Cash/Bank account was not found or is inactive.');
    const result = await pool.query(
      `SELECT t.id,t.tx_date,t.tx_type,t.cash_bank_account_id,c.account_name,t.amount,
              t.reference_number,t.description,t.source_type,t.source_id,t.journal_id,t.created_at
       FROM cash_bank_transactions t JOIN cash_bank_accounts c ON c.id=t.cash_bank_account_id
       WHERE ($1::uuid IS NULL OR t.cash_bank_account_id=$1::uuid)
         AND ($2::date IS NULL OR t.tx_date >= $2::date)
         AND ($3::date IS NULL OR t.tx_date <= $3::date)
       ORDER BY t.tx_date ASC,t.created_at ASC,t.id ASC`, [accountId || null, from, to]
    );
    const openingRows = await pool.query(
      `SELECT t.cash_bank_account_id,
         COALESCE(SUM(CASE WHEN t.tx_type IN ('CASH_RECEIPT','BANK_RECEIPT','BANK_TRANSFER_IN') THEN t.amount
                           WHEN t.tx_type IN ('CASH_PAYMENT','BANK_PAYMENT','BANK_TRANSFER_OUT') THEN -t.amount ELSE 0 END),0)::numeric AS movement
       FROM cash_bank_transactions t
       WHERE ($1::uuid IS NULL OR t.cash_bank_account_id=$1::uuid)
         AND ($2::date IS NOT NULL AND t.tx_date < $2::date)
       GROUP BY t.cash_bank_account_id`, [accountId || null, from]
    );
    const prior = new Map(openingRows.rows.map((r:any) => [r.cash_bank_account_id, Number(r.movement)]));
    const balances = new Map(accounts.rows.map((a:any) => [a.id, Number(a.opening_balance) + (prior.get(a.id) || 0)]));
    const openingBalance = Array.from(balances.values()).reduce((a,b)=>a+b,0);
    const rows = result.rows.map((t:any) => {
      const amount = Number(t.amount);
      const debit = inflow.has(t.tx_type) ? amount : 0;
      const credit = outflow.has(t.tx_type) ? amount : 0;
      const balance = (balances.get(t.cash_bank_account_id) || 0) + debit - credit;
      balances.set(t.cash_bank_account_id, balance);
      return { ...t, debit, credit, running_balance: balance };
    });
    const totalDebit = rows.reduce((s:number,r:any)=>s+r.debit,0);
    const totalCredit = rows.reduce((s:number,r:any)=>s+r.credit,0);
    return NextResponse.json({ accounts: accounts.rows, rows, openingBalance, totalDebit, totalCredit, closingBalance: openingBalance + totalDebit - totalCredit });
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to load Cash Book.' }, { status });
  }
}

export const GET = withRequestDatabaseMode(GETImpl);
