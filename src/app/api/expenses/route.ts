import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { nextDocNumber, postJournalEntry } from '@/lib/accounting';

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y,m,d] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(y,m-1,d));
  return parsed.getUTCFullYear()===y && parsed.getUTCMonth()===m-1 && parsed.getUTCDate()===d;
}
function respondError(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Expense operation failed.' }, { status });
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('expenses', 'view');
    const from = req.nextUrl.searchParams.get('from');
    const to = req.nextUrl.searchParams.get('to');
    if (from && !validDate(from)) throw new Error('From date must be a real YYYY-MM-DD date.');
    if (to && !validDate(to)) throw new Error('To date must be a real YYYY-MM-DD date.');
    if (from && to && from > to) throw new Error('From date cannot be later than To date.');
    const [categories,accounts,expenses] = await Promise.all([
      pool.query('SELECT id,name FROM expense_categories ORDER BY name'),
      pool.query("SELECT id,account_name,account_type,current_balance FROM cash_bank_accounts WHERE is_active=TRUE ORDER BY account_type,account_name"),
      pool.query(`SELECT e.id,e.expense_number,e.expense_date,e.description,e.amount,e.payment_method,e.reference,e.status,ec.name AS category_name,cba.account_name
        FROM expenses e JOIN expense_categories ec ON ec.id=e.category_id JOIN cash_bank_accounts cba ON cba.id=e.cash_bank_account_id
        WHERE ($1::date IS NULL OR e.expense_date >= $1::date) AND ($2::date IS NULL OR e.expense_date <= $2::date)
        ORDER BY e.expense_date DESC,e.created_at DESC LIMIT 300`, [from || null,to || null])
    ]);
    return NextResponse.json({ categories:categories.rows, accounts:accounts.rows, expenses:expenses.rows });
  } catch (error) { return respondError(error); }
}

async function POSTImpl(req: NextRequest) {
  const client = await pool.connect();
  try {
    const user = await requirePermission('expenses','create');
    const b = await req.json();
    const amount = Number(b.amount);
    if (!validDate(b.expenseDate)) throw new Error('Enter a real expense date in YYYY-MM-DD format.');
    if (!Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) throw new Error('Expense amount must be greater than zero and have at most two decimal places.');
    if (!b.categoryId || !b.cashBankAccountId || !String(b.description || '').trim()) throw new Error('Category, payment account and description are required.');
    await client.query('BEGIN');
    const category = await client.query('SELECT id FROM expense_categories WHERE id=$1',[b.categoryId]);
    if (!category.rowCount) throw new Error('Expense category was not found.');
    const account = await client.query('SELECT id,account_type,gl_account_id,current_balance FROM cash_bank_accounts WHERE id=$1 AND is_active=TRUE FOR UPDATE',[b.cashBankAccountId]);
    if (!account.rowCount) throw new Error('Selected Cash/Bank account is not active.');
    const a = account.rows[0];
    if (Number(a.current_balance) < amount) throw new Error('Insufficient balance in the selected Cash/Bank account.');
    const { rows: inserted } = await client.query(`INSERT INTO expenses (expense_number,expense_date,category_id,description,amount,payment_method,cash_bank_account_id,reference,entered_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id,expense_number`, [await nextDocNumber(client,'EXPENSE'),b.expenseDate,b.categoryId,String(b.description).trim(),amount,a.account_type,b.cashBankAccountId,String(b.reference||'').trim()||null,user.userId]);
    const expense = inserted[0];
    const journalId = await postJournalEntry(client,{ entryDate:b.expenseDate,sourceType:'EXPENSE',sourceId:expense.id,description:`Expense ${expense.expense_number}: ${String(b.description).trim()}`,createdBy:user.userId,lines:[
      {glCode:'5200',debit:amount,credit:0,memo:String(b.description).trim()},
      {glAccountId:a.gl_account_id,debit:0,credit:amount,memo:`Paid from ${a.account_type}`}
    ]});
    await client.query('UPDATE expenses SET journal_id=$2 WHERE id=$1',[expense.id,journalId]);
    const balanceUpdate = await client.query('UPDATE cash_bank_accounts SET current_balance=current_balance-$2 WHERE id=$1 AND is_active=TRUE AND current_balance >= $2 RETURNING id',[b.cashBankAccountId,amount]);
    if (balanceUpdate.rowCount !== 1) throw new Error('Cash/Bank balance changed or is insufficient; expense was not posted.');
    await client.query(`INSERT INTO cash_bank_transactions (tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by)
      VALUES ($1,$2,$3,$4,$5,$6,'EXPENSE',$7,$8,$9)`,[b.expenseDate,a.account_type==='CASH'?'CASH_PAYMENT':'BANK_PAYMENT',b.cashBankAccountId,amount,String(b.reference||'').trim()||expense.expense_number,`Expense ${expense.expense_number}: ${String(b.description).trim()}`,expense.id,journalId,user.userId]);
    await client.query('COMMIT');
    return NextResponse.json({ expense:{...expense,amount,journalId},message:'Expense posted to the Expense Control account and Cash/Bank.' },{status:201});
  } catch (error) { await client.query('ROLLBACK').catch(()=>{}); return respondError(error); }
  finally { client.release(); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
