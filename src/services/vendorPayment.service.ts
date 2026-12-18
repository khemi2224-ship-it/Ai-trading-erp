import type { Pool } from 'pg';
import { nextDocNumber, postJournalEntry } from '../lib/accounting';

export async function postVendorPayment(
  pool: Pool,
  input: {
    paymentDate: string;
    vendorId: string;
    amount: number;
    paymentMethod: 'CASH' | 'BANK' | 'CHEQUE';
    cashBankAccountId: string;
    specificPurchaseId?: string;
    manualAllocations?: Array<{ invoiceId: string; amount: number }>;
    referenceNumber?: string;
    remarks?: string;
    userId: string;
  }
) {
  const validMoney = (value: number) => Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
  if (!validMoney(input.amount) || input.amount <= 0) throw new Error('Payment amount must be greater than zero and have at most two decimal places.');
  const parsedPaymentDate = /^\d{4}-\d{2}-\d{2}$/.test(input.paymentDate) ? new Date(`${input.paymentDate}T00:00:00.000Z`) : null;
  if (!parsedPaymentDate || !Number.isFinite(parsedPaymentDate.getTime()) || parsedPaymentDate.toISOString().slice(0,10) !== input.paymentDate) throw new Error('Valid payment date is required.');
  if (input.manualAllocations !== undefined && input.specificPurchaseId) throw new Error('Choose either manual bill allocation or a specific bill, not both.');
  if (input.paymentMethod === 'CHEQUE') throw new Error('Cheque payments must be processed through the cheque register; cheque posting is not enabled in this build yet.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: vendorRows } = await client.query(`SELECT id FROM vendors WHERE id=$1 AND is_active=TRUE FOR UPDATE`, [input.vendorId]);
    if (!vendorRows.length) throw new Error('Supplier not found or inactive.');
    const { rows: accountCheck } = await client.query<{account_type:'CASH'|'BANK'}>(`SELECT account_type FROM cash_bank_accounts WHERE id=$1 AND is_active=TRUE FOR UPDATE`, [input.cashBankAccountId]);
    if (!accountCheck.length) throw new Error('Selected Cash/Bank account is missing or inactive.');
    if (accountCheck[0].account_type !== input.paymentMethod) throw new Error('Payment method does not match the selected Cash/Bank account.');
    const paymentNumber = await nextDocNumber(client, 'VENDOR_PAYMENT');
    const { rows: paymentRows } = await client.query(
      `INSERT INTO vendor_payments (payment_number,payment_date,vendor_id,amount,payment_method,cash_bank_account_id,specific_purchase_id,reference_number,remarks,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [paymentNumber,input.paymentDate,input.vendorId,input.amount,input.paymentMethod,input.cashBankAccountId,input.specificPurchaseId??null,input.referenceNumber??null,input.remarks??null,input.userId]
    );
    const paymentId = paymentRows[0].id;
    let remaining = Number(input.amount.toFixed(2));

    const allocateInvoice = async (invoice: {id:string;net_amount:string;paid_amount:string;credited_amount:string}, method:'SPECIFIC_BILL'|'FIFO', requestedAmount?: number) => {
      const due = Number((Number(invoice.net_amount)-Number(invoice.paid_amount)-Number(invoice.credited_amount)).toFixed(2));
      if (due <= 0 || remaining <= 0) return;
      const allocated = Math.min(remaining,due,requestedAmount ?? remaining);
      const after = Number((due-allocated).toFixed(2));
      await client.query(`UPDATE purchase_invoices SET paid_amount=paid_amount+$1 WHERE id=$2`,[allocated,invoice.id]);
      await client.query(
        `INSERT INTO vendor_payment_allocations (vendor_id,vendor_payment_id,purchase_invoice_id,allocated_amount,bill_remaining_after,allocation_method,allocated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [input.vendorId,paymentId,invoice.id,allocated,after,method,input.userId]
      );
      remaining=Number((remaining-allocated).toFixed(2));
    };

    if (input.manualAllocations !== undefined) {
      if (!Array.isArray(input.manualAllocations)) throw new Error('Manual bill allocations must be a list.');
      const seen = new Set<string>();
      let totalManual = 0;
      for (const item of input.manualAllocations) {
        if (!item || typeof item.invoiceId !== 'string' || !item.invoiceId) throw new Error('Each manual allocation needs a bill.');
        if (seen.has(item.invoiceId)) throw new Error('A bill can only be selected once.');
        seen.add(item.invoiceId);
        if (!validMoney(item.amount) || item.amount <= 0) throw new Error('Each allocated amount must be greater than zero and have at most two decimal places.');
        totalManual = Number((totalManual + Number(item.amount.toFixed(2))).toFixed(2));
      }
      if (input.manualAllocations.length === 0) throw new Error('Select at least one bill for manual allocation.');
      if (totalManual - Number(input.amount.toFixed(2)) > 0.001) throw new Error('Bill allocations cannot exceed the payment amount.');
      for (const item of [...input.manualAllocations].sort((a,b)=>a.invoiceId.localeCompare(b.invoiceId))) {
        const {rows} = await client.query<{id:string;net_amount:string;paid_amount:string;credited_amount:string}>(
          `SELECT id,net_amount,paid_amount,credited_amount FROM purchase_invoices WHERE id=$1 AND vendor_id=$2 AND status='POSTED' FOR UPDATE`,
          [item.invoiceId,input.vendorId]
        );
        if (!rows.length) throw new Error('A selected bill does not belong to this supplier or is not posted.');
        const due = Number((Number(rows[0].net_amount)-Number(rows[0].paid_amount)-Number(rows[0].credited_amount)).toFixed(2));
        if (Number(item.amount.toFixed(2)) > due + 0.001) throw new Error(`Allocation for bill ${rows[0].id} exceeds its outstanding balance.`);
        await allocateInvoice(rows[0],'SPECIFIC_BILL',Number(item.amount.toFixed(2)));
      }
    } else if (input.specificPurchaseId) {
      const {rows} = await client.query<{id:string;net_amount:string;paid_amount:string;credited_amount:string}>(
        `SELECT id,net_amount,paid_amount,credited_amount FROM purchase_invoices WHERE id=$1 AND vendor_id=$2 AND status='POSTED' FOR UPDATE`,
        [input.specificPurchaseId,input.vendorId]
      );
      if (!rows.length) throw new Error('Selected bill does not belong to this supplier or is not posted.');
      const specificDue = Number((Number(rows[0].net_amount)-Number(rows[0].paid_amount)-Number(rows[0].credited_amount)).toFixed(2));
      if (specificDue <= 0) throw new Error('Selected bill has no outstanding balance.');
      await allocateInvoice(rows[0],'SPECIFIC_BILL');
    }
    if (remaining > 0 && input.manualAllocations === undefined) {
      const {rows} = await client.query<{id:string;net_amount:string;paid_amount:string;credited_amount:string}>(
        `SELECT id,net_amount,paid_amount,credited_amount FROM purchase_invoices
         WHERE vendor_id=$1 AND status='POSTED' AND (net_amount-paid_amount-credited_amount)>0
         ORDER BY purchase_date ASC,created_at ASC FOR UPDATE`,[input.vendorId]
      );
      for (const invoice of rows) { if (remaining<=0) break; await allocateInvoice(invoice,'FIFO'); }
    }

    if (remaining > 0) {
      await client.query(`UPDATE vendor_payments SET unallocated_advance=$1 WHERE id=$2`,[remaining,paymentId]);
      await client.query(`UPDATE vendors SET advance_balance=advance_balance+$1 WHERE id=$2`,[remaining,input.vendorId]);
    }
    const {rows: accountRows} = await client.query<{gl_account_id:number;current_balance:string;account_type:'CASH'|'BANK'}>(
      `UPDATE cash_bank_accounts SET current_balance=current_balance-$1 WHERE id=$2 AND is_active=TRUE AND current_balance >= $1 RETURNING gl_account_id,current_balance,account_type`,
      [input.amount,input.cashBankAccountId]
    );
    if (!accountRows.length) throw new Error('Cash/Bank account is inactive, missing, or has insufficient recorded balance.');
    const allocated = Number((input.amount-remaining).toFixed(2));
    const lines: Parameters<typeof postJournalEntry>[1]['lines'] = [
      {glAccountId:accountRows[0].gl_account_id,debit:0,credit:input.amount,partyType:'CASH_BANK',partyId:input.cashBankAccountId},
    ];
    if (allocated>0) lines.push({glCode:'2010',debit:allocated,credit:0,partyType:'VENDOR',partyId:input.vendorId});
    if (remaining>0) lines.push({glCode:'1300',debit:remaining,credit:0,partyType:'VENDOR',partyId:input.vendorId,memo:'Unallocated supplier advance'});
    const journalId=await postJournalEntry(client,{entryDate:input.paymentDate,sourceType:'VENDOR_PAYMENT',sourceId:paymentId,description:`Vendor Payment ${paymentNumber}`,createdBy:input.userId,lines});
    await client.query(`UPDATE vendor_payments SET journal_id=$1 WHERE id=$2`,[journalId,paymentId]);
    await client.query(
      `INSERT INTO cash_bank_transactions (tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'VENDOR_PAYMENT',$7,$8,$9)`,
      [input.paymentDate,accountRows[0].account_type === 'CASH' ? 'CASH_PAYMENT' : 'BANK_PAYMENT',input.cashBankAccountId,input.amount,input.referenceNumber??null,`Vendor payment ${paymentNumber}`,paymentId,journalId,input.userId]
    );
    await client.query('COMMIT');
    return {paymentId,paymentNumber,unallocatedAdvance:remaining};
  } catch(error) { await client.query('ROLLBACK'); throw error; }
  finally { client.release(); }
}
