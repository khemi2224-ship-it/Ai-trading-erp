import type { Pool } from 'pg';
import { postJournalEntry } from '../lib/accounting';
type Input = { sourceId: string; reversalDate: string; reason: string; userId: string };
function validate(i: Input) {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(i.reversalDate) ? new Date(`${i.reversalDate}T00:00:00.000Z`) : null;
  if (!i.sourceId || !i.userId) throw new Error('Source document and authorised user are required.');
  if (!i.reason || i.reason.trim().length < 5 || i.reason.trim().length > 500) throw new Error('Enter a cancellation reason (5–500 characters).');
  if (!d || !Number.isFinite(d.getTime()) || d.toISOString().slice(0,10) !== i.reversalDate) throw new Error('Valid reversal date is required.');
}
async function reverse(pool: Pool, i: Input, kind: 'CUSTOMER_RECEIPT'|'VENDOR_PAYMENT') {
  validate(i); const customer = kind === 'CUSTOMER_RECEIPT';
  const docTable = customer ? 'customer_receipts' : 'vendor_payments';
  const partyTable = customer ? 'customers' : 'vendors';
  const allocTable = customer ? 'customer_payment_allocations' : 'vendor_payment_allocations';
  const allocDoc = customer ? 'customer_receipt_id' : 'vendor_payment_id';
  const invoiceTable = customer ? 'sales_invoices' : 'purchase_invoices';
  const invoiceKey = customer ? 'sales_invoice_id' : 'purchase_invoice_id';
  const cashType = kind;
  const reversalType = customer ? 'CUSTOMER_RECEIPT_REVERSAL' : 'VENDOR_PAYMENT_REVERSAL';
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: docs } = await client.query<any>(`SELECT * FROM ${docTable} WHERE id=$1 FOR UPDATE`, [i.sourceId]);
    const doc = docs[0]; if (!doc) throw new Error(`${customer?'Customer receipt':'Supplier payment'} not found.`);
    if (doc.status !== 'POSTED') throw new Error('This document has already been cancelled or reversed.');
    // Cheque-created bridge documents are reversed only through the Cheque Register.
    // This prevents the receipt/payment journal, allocations, and cheque journal from
    // being reversed independently or twice.
    if (doc.cheque_id) throw new Error('This receipt/payment is linked to a cheque. Reverse it from the Cheque Register to keep cheque and party ledgers in sync.');
    const partyId = customer ? doc.customer_id : doc.vendor_id;
    const { rows: parties } = await client.query(`SELECT id,advance_balance FROM ${partyTable} WHERE id=$1 FOR UPDATE`, [partyId]);
    if (!parties.length) throw new Error('Party record no longer exists.');
    const { rows: accounts } = await client.query<any>(`SELECT id,account_type,current_balance FROM cash_bank_accounts WHERE id=$1 FOR UPDATE`, [doc.cash_bank_account_id]);
    if (!accounts.length) throw new Error('Cash/Bank account not found.'); const account = accounts[0];
    const { rows: cash } = await client.query<any>(`SELECT * FROM cash_bank_transactions WHERE source_type=$1 AND source_id=$2 FOR UPDATE`, [cashType, doc.id]);
    if (cash.length !== 1) throw new Error('Expected exactly one original cash/bank transaction; manual review is required.');
    if (cash[0].is_reconciled) throw new Error('This transaction is reconciled. Unreconcile it before reversal.');
    if (customer && Number(account.current_balance)+0.0001 < Number(doc.amount)) throw new Error('Insufficient Cash/Bank balance to reverse this receipt safely.');
    const { rows: journals } = await client.query<any>(`SELECT * FROM journal_entries WHERE id=$1 FOR UPDATE`, [doc.journal_id]);
    if (!journals.length || journals[0].status !== 'POSTED') throw new Error('Original journal is missing or already reversed.');
    const { rows: lines } = await client.query<any>(`SELECT gl_account_id,debit,credit,party_type,party_id,memo FROM journal_lines WHERE journal_id=$1 ORDER BY id FOR UPDATE`, [doc.journal_id]);
    if (lines.length < 2) throw new Error('Original journal is incomplete.');
    const { rows: allocations } = await client.query<any>(`SELECT * FROM ${allocTable} WHERE ${allocDoc}=$1 AND is_reversed=FALSE ORDER BY id FOR UPDATE`, [doc.id]);
    for (const a of allocations) {
      const r = await client.query(`UPDATE ${invoiceTable} SET paid_amount=paid_amount-$1 WHERE id=$2 AND paid_amount >= $1`, [a.allocated_amount, a[invoiceKey]]);
      if (r.rowCount !== 1) throw new Error('Invoice/bill paid amount cannot be safely restored; reversal stopped.');
    }
    await client.query(`UPDATE ${allocTable} SET is_reversed=TRUE WHERE ${allocDoc}=$1 AND is_reversed=FALSE`, [doc.id]);
    const advance = Number(doc.unallocated_advance || 0);
    if (advance > 0) {
      const r = await client.query(`UPDATE ${partyTable} SET advance_balance=advance_balance-$1 WHERE id=$2 AND advance_balance >= $1`, [advance, partyId]);
      if (r.rowCount !== 1) throw new Error('Party advance balance cannot be safely restored; reversal stopped.');
    }
    if (customer) {
      const cashUpdate = await client.query(`UPDATE cash_bank_accounts SET current_balance=current_balance-$1 WHERE id=$2 AND is_active=TRUE AND current_balance >= $1 RETURNING id`, [doc.amount, account.id]);
      if (cashUpdate.rowCount !== 1) throw new Error('Cash/Bank balance changed or is insufficient; receipt reversal was stopped.');
    } else {
      const cashUpdate = await client.query(`UPDATE cash_bank_accounts SET current_balance=current_balance+$1 WHERE id=$2 AND is_active=TRUE RETURNING id`, [doc.amount, account.id]);
      if (cashUpdate.rowCount !== 1) throw new Error('Cash/Bank account is inactive; payment reversal was stopped.');
    }
    const reversalJournalId = await postJournalEntry(client, { entryDate:i.reversalDate, sourceType:reversalType, sourceId:doc.id,
      description:`Reversal of ${customer?'customer receipt':'supplier payment'} ${customer?doc.receipt_number:doc.payment_number}: ${i.reason.trim()}`, createdBy:i.userId,
      lines:lines.map((l:any)=>({glAccountId:Number(l.gl_account_id),debit:Number(l.credit),credit:Number(l.debit),partyType:l.party_type||undefined,partyId:l.party_id||undefined,memo:`Reversal: ${l.memo||''}`})) });
    await client.query(`UPDATE journal_entries SET status='REVERSED',reversed_by_id=$1 WHERE id=$2`, [reversalJournalId,doc.journal_id]);
    const txType = customer ? (account.account_type==='CASH'?'CASH_PAYMENT':'BANK_PAYMENT') : (account.account_type==='CASH'?'CASH_RECEIPT':'BANK_RECEIPT');
    await client.query(`INSERT INTO cash_bank_transactions (tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [i.reversalDate,txType,account.id,doc.amount,doc.reference_number,`Reversal of ${customer?doc.receipt_number:doc.payment_number}`,reversalType,doc.id,reversalJournalId,i.userId]);
    await client.query(`UPDATE ${docTable} SET status='CANCELLED',cancelled_by=$1,cancelled_at=NOW(),cancellation_reason=$2 WHERE id=$3`, [i.userId,i.reason.trim(),doc.id]);
    await client.query('COMMIT');
    return {sourceId:doc.id,sourceNumber:customer?doc.receipt_number:doc.payment_number,reversalJournalId,reversedAmount:Number(doc.amount),restoredAllocations:allocations.length,reversedAdvance:advance};
  } catch(e) { await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}
export const reverseCustomerReceipt = (pool:Pool,i:Input) => reverse(pool,i,'CUSTOMER_RECEIPT');
export const reverseVendorPayment = (pool:Pool,i:Input) => reverse(pool,i,'VENDOR_PAYMENT');
