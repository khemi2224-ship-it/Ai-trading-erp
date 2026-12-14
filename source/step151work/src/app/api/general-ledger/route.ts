import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function errorResponse(error: unknown) {
  if (error instanceof AuthError) return NextResponse.json({ error: error.message }, { status: error.status });
  const dbError = error as { code?: string };
  if (dbError?.code === '23505') {
    return NextResponse.json({ error: 'This account code already exists. Please use a different code.' }, { status: 409 });
  }
  return NextResponse.json({ error: error instanceof Error ? error.message : 'General Ledger request failed.' }, { status: 400 });
}
function validDate(value: string | null) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('general-ledger', 'view');
    const accountId = req.nextUrl.searchParams.get('accountId');
    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');
    if (!validDate(from) || !validDate(to)) throw new Error('Enter valid report dates.');
    if (from && to && from > to) throw new Error('From date cannot be after To date.');
    const accounts = await pool.query(`SELECT id,code,name,account_type,is_system,is_active FROM chart_of_accounts WHERE is_active ORDER BY code`);
    if (!accountId) return NextResponse.json({ accounts: accounts.rows, selectedAccount: null, openingBalance: 0, totals: { debit: 0, credit: 0 }, lines: [] });
    const account = accounts.rows.find((a: { id: number }) => String(a.id) === accountId);
    if (!account) throw new Error('Selected account was not found or is inactive.');
    const opening = await pool.query(`SELECT COALESCE(SUM(jl.debit),0)::numeric AS debit,COALESCE(SUM(jl.credit),0)::numeric AS credit FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_id WHERE jl.gl_account_id=$1 AND je.status='POSTED' AND ($2::date IS NOT NULL AND je.entry_date<$2::date)`, [accountId, from]);
    const lines = await pool.query(`SELECT je.id AS journal_id,je.entry_number,je.entry_date,je.source_type,je.description,je.status,jl.id AS line_id,jl.debit,jl.credit,jl.memo,jl.party_type,jl.party_id FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_id WHERE jl.gl_account_id=$1 AND je.status='POSTED' AND ($2::date IS NULL OR je.entry_date >= $2::date) AND ($3::date IS NULL OR je.entry_date <= $3::date) ORDER BY je.entry_date,je.created_at,jl.id`, [accountId, from, to]);
    const totals = await pool.query(`SELECT COALESCE(SUM(jl.debit),0)::numeric AS debit,COALESCE(SUM(jl.credit),0)::numeric AS credit FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_id WHERE jl.gl_account_id=$1 AND je.status='POSTED' AND ($2::date IS NULL OR je.entry_date >= $2::date) AND ($3::date IS NULL OR je.entry_date <= $3::date)`, [accountId, from, to]);
    const normalDebit = ['ASSET', 'EXPENSE'].includes(account.account_type);
    const openingBalance = Number(opening.rows[0].debit) - Number(opening.rows[0].credit);
    return NextResponse.json({ accounts: accounts.rows, selectedAccount: account, normalSide: normalDebit ? 'DEBIT' : 'CREDIT', openingBalance: normalDebit ? openingBalance : -openingBalance, totals: { debit: Number(totals.rows[0].debit), credit: Number(totals.rows[0].credit) }, lines: lines.rows });
  } catch (error) { return errorResponse(error); }
}

async function POSTImpl(req: NextRequest) {
  try {
    await requirePermission('general-ledger', 'create');
    const body = await req.json();
    const code = String(body.code || '').trim();
    const name = String(body.name || '').trim();
    const type = String(body.accountType || '');
    if (!/^\d{3,20}$/.test(code)) throw new Error('Account code must contain 3 to 20 digits.');
    if (!name || name.length > 150) throw new Error('Enter an account name (maximum 150 characters).');
    if (!['ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE'].includes(type)) throw new Error('Select a valid account type.');
    const duplicate = await pool.query(`SELECT id FROM chart_of_accounts WHERE code=$1 LIMIT 1`, [code]);
    if (duplicate.rowCount) {
      return NextResponse.json({ error: 'This account code already exists. Please use a different code.' }, { status: 409 });
    }
    const result = await pool.query(`INSERT INTO chart_of_accounts (code,name,account_type,is_system,is_active) VALUES ($1,$2,$3,FALSE,TRUE) RETURNING id,code,name,account_type,is_system,is_active`, [code,name,type]);
    return NextResponse.json({ account: result.rows[0] }, { status: 201 });
  } catch (error) { return errorResponse(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
