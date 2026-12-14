import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';

async function POSTImpl(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const client = await pool.connect();
  try {
    const user = await requirePermission('bank-reconciliation', 'edit');
    const { id } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      throw new Error('Invalid reconciliation statement ID.');
    }
    const body = await req.json();
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
    if (reason.length < 10 || reason.length > 1000) throw new Error('Correction reason must contain 10 to 1000 characters.');

    await client.query('BEGIN');
    const statement = await client.query(
      `SELECT id,cash_bank_account_id,status FROM bank_reconciliation_statements WHERE id=$1::uuid FOR UPDATE`, [id]
    );
    if (!statement.rowCount) throw new Error('Reconciliation statement was not found.');
    if (statement.rows[0].status !== 'FINALIZED') throw new Error('Only a finalized statement can be reopened. This statement has already been reopened.');
    await client.query(`SELECT id FROM cash_bank_accounts WHERE id=$1::uuid FOR UPDATE`, [statement.rows[0].cash_bank_account_id]);
    const items = await client.query(
      `SELECT cash_bank_transaction_id FROM bank_reconciliation_statement_items WHERE statement_id=$1::uuid AND is_active=TRUE FOR UPDATE`, [id]
    );
    if (!items.rowCount) throw new Error('No active reconciled transactions were found; statement cannot be reopened.');
    const txIds = items.rows.map((row: { cash_bank_transaction_id: string }) => row.cash_bank_transaction_id);
    const released = await client.query(
      `UPDATE cash_bank_transactions SET is_reconciled=FALSE,reconciled_at=NULL
       WHERE id=ANY($1::uuid[]) AND cash_bank_account_id=$2::uuid AND is_reconciled=TRUE`,
      [txIds, statement.rows[0].cash_bank_account_id]
    );
    if (released.rowCount !== txIds.length) throw new Error('Some transactions no longer match this statement. No changes were saved; investigate before reopening.');
    await client.query(
      `UPDATE bank_reconciliation_statement_items SET is_active=FALSE WHERE statement_id=$1::uuid AND is_active=TRUE`, [id]
    );
    await client.query(`UPDATE bank_reconciliation_statements SET status='REOPENED' WHERE id=$1::uuid`, [id]);
    await client.query(
      `INSERT INTO bank_reconciliation_correction_events(statement_id,action,reason,affected_transaction_count,performed_by)
       VALUES($1::uuid,'REOPEN',$2,$3,$4::uuid)`, [id, reason, txIds.length, user.userId]
    );
    await client.query('COMMIT');
    return NextResponse.json({ statementId: id, status: 'REOPENED', releasedTransactionCount: txIds.length, reason });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    const status = error instanceof AuthError ? error.status : 400;
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to reopen reconciliation.' }, { status });
  } finally { client.release(); }
}

export const POST = withRequestDatabaseMode(POSTImpl);
