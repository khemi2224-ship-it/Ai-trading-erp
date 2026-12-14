import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

function moneyValue(value: unknown, field: string): number {
  const amount = Number(value);
  if (value === null || value === undefined || value === '' || !Number.isFinite(amount) || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) {
    throw new Error(`${field} must be a valid amount with at most two decimal places.`);
  }
  return Number(amount.toFixed(2));
}

function dateValue(value: string | null, field: string): string | null {
  if (!value) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error(`${field} must use YYYY-MM-DD.`);
  const d = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw new Error(`${field} must be a real calendar date.`);
  return value;
}

async function GETImpl(req: NextRequest) {
  try {
    await requirePermission('bank-reconciliation', 'view');
    const from = dateValue(req.nextUrl.searchParams.get('from'), 'From date');
    const to = dateValue(req.nextUrl.searchParams.get('to'), 'To date');
    const accountId = req.nextUrl.searchParams.get('accountId');
    if (!from || !to) throw new Error('Select both statement period dates.');
    if (from > to) throw new Error('From date cannot be later than To date.');
    const accounts = await pool.query(
      `SELECT id,account_name,bank_name,account_number,opening_balance,current_balance
       FROM cash_bank_accounts WHERE is_active=TRUE AND account_type='BANK'
       AND ($1::uuid IS NULL OR id=$1::uuid) ORDER BY account_name`, [accountId || null]
    );
    if (accountId && !accounts.rowCount) throw new Error('Selected bank account was not found or is inactive.');
    const statements = accountId ? await pool.query(
      `SELECT id,period_from,period_to,statement_opening,statement_closing,selected_movement,difference,reconciled_count,reconciled_at,status,
              (SELECT COUNT(*)::int FROM bank_reconciliation_statement_items i WHERE i.statement_id=s.id) AS saved_item_count,
              (SELECT COUNT(*)::int FROM bank_reconciliation_statement_items i WHERE i.statement_id=s.id AND i.is_active=TRUE) AS active_item_count
       FROM bank_reconciliation_statements s WHERE cash_bank_account_id=$1::uuid
         AND period_to >= $2::date AND period_from <= $3::date ORDER BY period_to DESC,reconciled_at DESC LIMIT 50`, [accountId, from, to]
    ) : { rows: [] };
    const transactions = accountId ? await pool.query(
      `SELECT id,tx_date,tx_type,amount,reference_number,description,is_reconciled,reconciled_at,
              CASE WHEN tx_type IN ('BANK_RECEIPT','BANK_TRANSFER_IN') THEN amount ELSE -amount END AS signed_amount
       FROM cash_bank_transactions
       WHERE cash_bank_account_id=$1::uuid AND tx_date >= $2::date AND tx_date <= $3::date
       ORDER BY tx_date,created_at,id`, [accountId, from, to]
    ) : { rows: [] };
    const correctionEvents = accountId ? await pool.query(
      `SELECT e.id,e.statement_id,e.action,e.reason,e.affected_transaction_count,e.performed_at,
              u.full_name AS performed_by_name,s.period_from,s.period_to,s.statement_opening,s.statement_closing,
              a.account_name,a.bank_name
       FROM bank_reconciliation_correction_events e
       JOIN bank_reconciliation_statements s ON s.id=e.statement_id
       JOIN cash_bank_accounts a ON a.id=s.cash_bank_account_id
       JOIN users u ON u.id=e.performed_by
       WHERE s.cash_bank_account_id=$1::uuid AND s.period_to >= $2::date AND s.period_from <= $3::date
       ORDER BY e.performed_at DESC LIMIT 500`, [accountId, from, to]
    ) : { rows: [] };
    return NextResponse.json({ accounts: accounts.rows, transactions: transactions.rows, statements: statements.rows, correctionEvents: correctionEvents.rows });
  } catch (error) {
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to load bank reconciliation.' }, { status });
  }
}

async function POSTImpl(req: NextRequest) {
  const client = await pool.connect();
  try {
    const user = await requirePermission('bank-reconciliation', 'edit');
    const body = await req.json();
    const accountId = String(body.accountId || '');
    const from = dateValue(body.from, 'From date');
    const to = dateValue(body.to, 'To date');
    const statementOpening = moneyValue(body.statementOpening, 'Statement opening balance');
    const statementClosing = moneyValue(body.statementClosing, 'Statement closing balance');
    const ids = Array.isArray(body.transactionIds) ? body.transactionIds : null;
    if (!accountId || !from || !to || from > to) throw new Error('Select a bank account and valid statement period.');
    if (!ids || ids.length === 0 || ids.length > 500 || ids.some((id: unknown) => typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))) throw new Error('Select between 1 and 500 valid bank transactions to reconcile.');
    if (new Set(ids).size !== ids.length) throw new Error('Duplicate transaction selected.');

    await client.query('BEGIN');
    const account = await client.query(`SELECT id FROM cash_bank_accounts WHERE id=$1::uuid AND account_type='BANK' AND is_active=TRUE FOR UPDATE`, [accountId]);
    if (!account.rowCount) throw new Error('Selected bank account was not found or is inactive.');
    const selected = await client.query(
      `SELECT id,tx_type,amount,is_reconciled FROM cash_bank_transactions
       WHERE cash_bank_account_id=$1::uuid AND id=ANY($2::uuid[]) AND tx_date >= $3::date AND tx_date <= $4::date FOR UPDATE`,
      [accountId, ids, from, to]
    );
    if (selected.rowCount !== ids.length) throw new Error('One or more selected transactions do not belong to this bank account or statement period.');
    if (selected.rows.some((row: any) => row.is_reconciled)) throw new Error('A selected transaction has already been reconciled.');
    const validTypes = new Set(['BANK_RECEIPT', 'BANK_TRANSFER_IN', 'BANK_PAYMENT', 'BANK_TRANSFER_OUT']);
    if (selected.rows.some((row: any) => !validTypes.has(row.tx_type))) throw new Error('Selected list contains a transaction that is not a valid bank movement.');
    if (selected.rows.some((row: any) => { const amount = Number(row.amount); return !Number.isFinite(amount) || amount <= 0 || Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8; })) throw new Error('A selected bank transaction has an invalid amount.');
    const net = selected.rows.reduce((sum: number, row: any) => {
      const amount = Number(row.amount);
      return sum + (['BANK_RECEIPT', 'BANK_TRANSFER_IN'].includes(row.tx_type) ? amount : -amount);
    }, 0);
    const expectedClosing = statementOpening + net;
    const difference = Number((statementClosing - expectedClosing).toFixed(2));
    if (Math.abs(difference) > 0.01) throw new Error(`Statement does not balance. Selected transactions give PKR ${expectedClosing.toFixed(2)}; statement closing is PKR ${statementClosing.toFixed(2)}; difference PKR ${difference.toFixed(2)}. Select or review transactions before finalizing.`);
    const selectedMovement = Number(net.toFixed(2));
    const statement = await client.query(
      `INSERT INTO bank_reconciliation_statements
        (cash_bank_account_id,period_from,period_to,statement_opening,statement_closing,selected_movement,difference,reconciled_count,reconciled_by)
       VALUES($1::uuid,$2::date,$3::date,$4,$5,$6,$7,$8,$9::uuid) RETURNING id`,
      [accountId, from, to, statementOpening, statementClosing, selectedMovement, difference, selected.rowCount, user.userId]
    );
    await client.query(
      `INSERT INTO bank_reconciliation_statement_items(statement_id,cash_bank_transaction_id)
       SELECT $1::uuid, unnest($2::uuid[])`, [statement.rows[0].id, ids]
    );
    const marked = await client.query(
      `UPDATE cash_bank_transactions SET is_reconciled=TRUE,reconciled_at=$3::date
       WHERE cash_bank_account_id=$1::uuid AND id=ANY($2::uuid[]) AND is_reconciled=FALSE`, [accountId, ids, to]
    );
    if (marked.rowCount !== ids.length) throw new Error('A bank transaction changed during reconciliation. No statement was saved; refresh and try again.');
    await client.query('COMMIT');
    return NextResponse.json({ statementId: statement.rows[0].id, reconciledCount: marked.rowCount, statementOpening, statementClosing, selectedMovement, difference: 0, reconciledAt: to });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to finalize reconciliation.' }, { status });
  } finally { client.release(); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
