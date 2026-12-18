import type { Pool } from 'pg';
import { postJournalEntry } from '../lib/accounting';

export async function approveSalesmanSettlement(pool: Pool, settlementId: string, superAdminId: string) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query<{
      id: string;
      settlement_number: string;
      settlement_date: string;
      salesman_id: string;
      cash_bank_account_id: string | null;
      total_payment_collected: string;
      shortage_amount: string;
      extra_collection_amount: string;
      status: string;
    }>(`SELECT * FROM salesman_settlements WHERE id = $1 FOR UPDATE`, [settlementId]);

    if (!rows.length) throw new Error('Settlement not found.');
    const s = rows[0];
    if (s.status !== 'PENDING') throw new Error('Only PENDING settlements can be approved.');

    const collected = Number(s.total_payment_collected);
    const shortage = Number(s.shortage_amount);
    const extra = Number(s.extra_collection_amount);
    if (![collected, shortage, extra].every(Number.isFinite) || collected < 0 || shortage < 0 || extra < 0) throw new Error('Settlement amounts are invalid.');
    if (collected > 0 && !s.cash_bank_account_id) throw new Error('Select a Cash/Bank account before approving collected cash.');
    const lines: Parameters<typeof postJournalEntry>[1]['lines'] = [];

    if (collected > 0 && s.cash_bank_account_id) {
      const { rows: cb } = await client.query<{ gl_account_id: number; account_type: 'CASH' | 'BANK' }>(
        `UPDATE cash_bank_accounts SET current_balance = current_balance + $1 WHERE id = $2 AND is_active = TRUE RETURNING gl_account_id, account_type`,
        [collected, s.cash_bank_account_id]
      );
      if (!cb.length) throw new Error('Selected cash/bank account is missing or inactive.');
      lines.push({ glAccountId: cb[0].gl_account_id, debit: collected, credit: 0, partyType: 'CASH_BANK', partyId: s.cash_bank_account_id });
      lines.push({ glCode: '1150', debit: 0, credit: collected, partyType: 'SALESMAN', partyId: s.salesman_id, memo: 'Cash deposited by salesman' });
    }
    if (shortage > 0) {
      lines.push({ glCode: '1150', debit: shortage, credit: 0, partyType: 'SALESMAN', partyId: s.salesman_id, memo: 'Salesman shortage' });
      lines.push({ glCode: '4100', debit: 0, credit: shortage, memo: 'Shortage claim recognized in Settlement Control' });
    }
    if (extra > 0) {
      lines.push({ glCode: '5200', debit: extra, credit: 0, memo: 'Settlement extra collection clearing' });
      lines.push({ glCode: '1150', debit: 0, credit: extra, partyType: 'SALESMAN', partyId: s.salesman_id, memo: 'Salesman extra collection' });
    }

    let journalId: string | null = null;
    if (lines.length > 0) {
      journalId = await postJournalEntry(client, {
        entryDate: s.settlement_date,
        sourceType: 'SALESMAN_SETTLEMENT',
        sourceId: s.id,
        description: `Salesman Settlement ${s.settlement_number}`,
        createdBy: superAdminId,
        approvedBy: superAdminId,
        lines,
      });
    }

    if (collected > 0 && journalId && s.cash_bank_account_id) {
      const { rows: accountTypeRows } = await client.query<{account_type:'CASH'|'BANK'}>(`SELECT account_type FROM cash_bank_accounts WHERE id=$1`,[s.cash_bank_account_id]);
      if (!accountTypeRows.length) throw new Error('Cash/Bank account not found.');
      await client.query(
        `INSERT INTO cash_bank_transactions (tx_date,tx_type,cash_bank_account_id,amount,description,source_type,source_id,journal_id,created_by)
         VALUES ($1,$2,$3,$4,$5,'SALESMAN_SETTLEMENT',$6,$7,$8)`,
        [s.settlement_date,accountTypeRows[0].account_type==='CASH'?'CASH_RECEIPT':'BANK_RECEIPT',s.cash_bank_account_id,collected,`Salesman settlement ${s.settlement_number}`,s.id,journalId,superAdminId]
      );
    }

    await client.query(
      `UPDATE salesman_settlements SET status = 'APPROVED', approved_by = $1, journal_id = $2 WHERE id = $3`,
      [superAdminId, journalId, s.id]
    );
    await client.query(
      `INSERT INTO audit_logs (user_id, user_name, entity_type, entity_id, action_type, approved_by, new_value)
       SELECT id, full_name, 'SALESMAN_SETTLEMENT', $2, 'APPROVE', $1, $3::jsonb FROM users WHERE id = $1`,
      [superAdminId, s.id, JSON.stringify({ collected, shortage, extra })]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
