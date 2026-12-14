import type { Pool } from 'pg';
import { nextDocNumber, postJournalEntry } from '../lib/accounting';

export async function postCustomerReceipt(
  pool: Pool,
  input: {
    receiptDate: string;
    customerId: string;
    amount: number;
    paymentMethod: 'CASH' | 'BANK' | 'CHEQUE';
    cashBankAccountId: string;
    specificInvoiceId?: string;
    manualAllocations?: Array<{ invoiceId: string; amount: number }>;
    referenceNumber?: string;
    remarks?: string;
    userId: string;
  }
) {
  const validMoney = (value: number) => Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
  const parsedReceiptDate = /^\d{4}-\d{2}-\d{2}$/.test(input.receiptDate)
    ? new Date(`${input.receiptDate}T00:00:00.000Z`)
    : null;
  if (!parsedReceiptDate || !Number.isFinite(parsedReceiptDate.getTime()) || parsedReceiptDate.toISOString().slice(0, 10) !== input.receiptDate) {
    throw new Error('Valid receipt date is required.');
  }
  if (!input.customerId || !input.cashBankAccountId || !input.userId) throw new Error('Customer, Cash/Bank account, and posting user are required.');
  if (!validMoney(input.amount) || input.amount <= 0) throw new Error('Receipt amount must be greater than zero and have at most two decimal places.');
  if (input.manualAllocations !== undefined && input.specificInvoiceId) throw new Error('Choose either manual allocation or a specific invoice, not both.');
  if (input.paymentMethod === 'CHEQUE') throw new Error('Cheque receipts must be processed through the cheque register; cheque posting is not enabled in this build yet.');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: customerRows } = await client.query(`SELECT id FROM customers WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [input.customerId]);
    if (!customerRows.length) throw new Error('Customer not found or inactive.');

    const { rows: accountRows } = await client.query<{ account_type: 'CASH' | 'BANK' }>(`SELECT account_type FROM cash_bank_accounts WHERE id = $1 AND is_active = TRUE FOR UPDATE`, [input.cashBankAccountId]);
    if (!accountRows.length) throw new Error('Selected cash/bank account is missing or inactive.');
    if (accountRows[0].account_type !== input.paymentMethod) throw new Error('Payment method does not match the selected cash/bank account.');

    const receiptNumber = await nextDocNumber(client, 'CUSTOMER_RECEIPT');
    const { rows: recRows } = await client.query<{ id: string }>(
      `INSERT INTO customer_receipts (
         receipt_number, receipt_date, customer_id, amount,
         payment_method, cash_bank_account_id, specific_invoice_id,
         reference_number, remarks, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [
        receiptNumber, input.receiptDate, input.customerId, input.amount,
        input.paymentMethod, input.cashBankAccountId, input.specificInvoiceId ?? null,
        input.referenceNumber ?? null, input.remarks ?? null, input.userId
      ]
    );
    const receiptId = recRows[0].id;

    let remainingPayment = Number(input.amount.toFixed(2));

    if (input.manualAllocations !== undefined) {
      if (!Array.isArray(input.manualAllocations)) throw new Error('Manual invoice allocations must be a list.');
      if (input.manualAllocations.length === 0) throw new Error('Select at least one outstanding invoice for manual allocation.');
      const seen = new Set<string>();
      const totalManual = Number(input.manualAllocations.reduce((sum, item) => {
        if (!item || typeof item.invoiceId !== 'string' || !item.invoiceId) throw new Error('Each manual allocation needs an invoice.');
        if (seen.has(item.invoiceId)) throw new Error('An invoice can only be selected once.');
        seen.add(item.invoiceId);
        if (!validMoney(item.amount) || item.amount <= 0) throw new Error('Each allocated amount must be greater than zero and have at most two decimal places.');
        return sum + Number(item.amount.toFixed(2));
      }, 0).toFixed(2));
      if (totalManual - Number(input.amount.toFixed(2)) > 0.001) throw new Error('Invoice allocations cannot exceed the receipt amount.');
      for (const item of [...input.manualAllocations].sort((a, b) => a.invoiceId.localeCompare(b.invoiceId))) {
        const { rows } = await client.query<{ id: string; net_amount: string; paid_amount: string; credited_amount: string }>(
          `SELECT id, net_amount, paid_amount, credited_amount FROM sales_invoices
           WHERE id = $1 AND customer_id = $2 AND status = 'POSTED' FOR UPDATE`,
          [item.invoiceId, input.customerId]
        );
        if (!rows.length) throw new Error('A selected invoice does not belong to this customer or is not posted.');
        const inv = rows[0];
        const due = Number((Number(inv.net_amount) - Number(inv.paid_amount) - Number(inv.credited_amount)).toFixed(2));
        const allocate = Number(item.amount.toFixed(2));
        if (allocate > due + 0.001) throw new Error(`Allocation for invoice ${inv.id} exceeds its outstanding balance.`);
        const remainingAfter = Number((due - allocate).toFixed(2));
        await client.query(`UPDATE sales_invoices SET paid_amount = paid_amount + $1 WHERE id = $2`, [allocate, inv.id]);
        await client.query(
          `INSERT INTO customer_payment_allocations (customer_id, customer_receipt_id, sales_invoice_id, allocated_amount, invoice_remaining_after, allocation_method, allocated_by)
           VALUES ($1,$2,$3,$4,$5,'MANUAL',$6)`,
          [input.customerId, receiptId, inv.id, allocate, remainingAfter, input.userId]
        );
        remainingPayment = Number((remainingPayment - allocate).toFixed(2));
      }
    } else if (input.specificInvoiceId) {
      const { rows: specRows } = await client.query<{ id: string; net_amount: string; paid_amount: string; credited_amount: string }>(
        `SELECT id, net_amount, paid_amount, credited_amount FROM sales_invoices
         WHERE id = $1 AND customer_id = $2 AND status = 'POSTED' FOR UPDATE`,
        [input.specificInvoiceId, input.customerId]
      );
      if (!specRows.length) throw new Error('Referenced invoice does not belong to this customer.');

      const inv = specRows[0];
      const due = Number((Number(inv.net_amount) - Number(inv.paid_amount) - Number(inv.credited_amount)).toFixed(2));
      const allocate = Math.min(remainingPayment, Math.max(0, due));

      if (allocate > 0) {
        const remainingAfter = Number((due - allocate).toFixed(2));
        await client.query(`UPDATE sales_invoices SET paid_amount = paid_amount + $1 WHERE id = $2`, [allocate, inv.id]);
        await client.query(
          `INSERT INTO customer_payment_allocations (
             customer_id, customer_receipt_id, sales_invoice_id,
             allocated_amount, invoice_remaining_after, allocation_method, allocated_by
           ) VALUES ($1,$2,$3,$4,$5,'SPECIFIC_INVOICE',$6)`,
          [input.customerId, receiptId, inv.id, allocate, remainingAfter, input.userId]
        );
        remainingPayment = Number((remainingPayment - allocate).toFixed(2));
      }
    }

    if (remainingPayment > 0 && input.manualAllocations === undefined) {
      const { rows: openInvoices } = await client.query<{ id: string; net_amount: string; paid_amount: string; credited_amount: string }>(
        `SELECT id, net_amount, paid_amount, credited_amount FROM sales_invoices
         WHERE customer_id = $1 AND status = 'POSTED' AND (net_amount - paid_amount - credited_amount) > 0
         ORDER BY invoice_date ASC, created_at ASC FOR UPDATE`,
        [input.customerId]
      );

      for (const inv of openInvoices) {
        if (remainingPayment <= 0) break;
        const due = Number((Number(inv.net_amount) - Number(inv.paid_amount) - Number(inv.credited_amount)).toFixed(2));
        if (due <= 0) continue;

        const allocate = Math.min(remainingPayment, due);
        const remainingAfter = Number((due - allocate).toFixed(2));

        await client.query(`UPDATE sales_invoices SET paid_amount = paid_amount + $1 WHERE id = $2`, [allocate, inv.id]);
        await client.query(
          `INSERT INTO customer_payment_allocations (
             customer_id, customer_receipt_id, sales_invoice_id,
             allocated_amount, invoice_remaining_after, allocation_method, allocated_by
           ) VALUES ($1,$2,$3,$4,$5,'FIFO',$6)`,
          [input.customerId, receiptId, inv.id, allocate, remainingAfter, input.userId]
        );
        remainingPayment = Number((remainingPayment - allocate).toFixed(2));
      }
    }

    if (remainingPayment > 0) {
      await client.query(`UPDATE customer_receipts SET unallocated_advance = $1 WHERE id = $2`, [remainingPayment, receiptId]);
      await client.query(`UPDATE customers SET advance_balance = advance_balance + $1 WHERE id = $2`, [remainingPayment, input.customerId]);
    }

    const { rows: cb } = await client.query<{ account_type: 'CASH' | 'BANK'; gl_account_id: number }>(
      `UPDATE cash_bank_accounts SET current_balance = current_balance + $1 WHERE id = $2 AND is_active = TRUE RETURNING account_type, gl_account_id`,
      [input.amount, input.cashBankAccountId]
    );
    if (!cb.length) throw new Error('Selected cash/bank account is missing or inactive.');
    const allocatedToInvoices = Number((input.amount - remainingPayment).toFixed(2));

    const journalLines: Parameters<typeof postJournalEntry>[1]['lines'] = [
      { glAccountId: cb[0].gl_account_id, debit: input.amount, credit: 0, partyType: 'CASH_BANK', partyId: input.cashBankAccountId },
    ];
    if (allocatedToInvoices > 0) {
      journalLines.push({ glCode: '1100', debit: 0, credit: allocatedToInvoices, partyType: 'CUSTOMER', partyId: input.customerId });
    }
    if (remainingPayment > 0) {
      journalLines.push({ glCode: '2100', debit: 0, credit: remainingPayment, partyType: 'CUSTOMER', partyId: input.customerId });
    }

    const journalId = await postJournalEntry(client, {
      entryDate: input.receiptDate,
      sourceType: 'CUSTOMER_RECEIPT',
      sourceId: receiptId,
      description: `Customer Receipt ${receiptNumber}`,
      createdBy: input.userId,
      lines: journalLines,
    });

    await client.query(`UPDATE customer_receipts SET journal_id = $1 WHERE id = $2`, [journalId, receiptId]);
    await client.query(
      `INSERT INTO cash_bank_transactions (tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by)
       VALUES ($1,$2,$3,$4,$5,$6,'CUSTOMER_RECEIPT',$7,$8,$9)`,
      [input.receiptDate, cb[0].account_type === 'CASH' ? 'CASH_RECEIPT' : 'BANK_RECEIPT', input.cashBankAccountId, input.amount, input.referenceNumber ?? null, `Customer receipt ${receiptNumber}`, receiptId, journalId, input.userId]
    );
    await client.query('COMMIT');
    return { receiptId, receiptNumber, unallocatedAdvance: remainingPayment };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
