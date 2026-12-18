import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { postCustomerReceipt } from '@/services/customerReceipt.service';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Customer receipt request failed.' }, { status });
}
function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

async function GETImpl() {
  try {
    await requirePermission('receipts', 'view');
    const [customers, accounts, invoices, receipts] = await Promise.all([
      pool.query(`SELECT id,customer_code,customer_name,advance_balance FROM customers WHERE is_active ORDER BY customer_name`),
      pool.query(`SELECT id,account_name,account_type,current_balance FROM cash_bank_accounts WHERE is_active ORDER BY account_type,account_name`),
      pool.query(`SELECT si.id,si.invoice_number,si.invoice_date,si.net_amount,si.paid_amount,si.credited_amount,c.id AS customer_id,c.customer_name FROM sales_invoices si JOIN customers c ON c.id=si.customer_id WHERE si.status='POSTED' AND si.net_amount-si.paid_amount-si.credited_amount>0 ORDER BY si.invoice_date,si.created_at`),
      pool.query(`SELECT cr.id,cr.receipt_number,cr.receipt_date,c.customer_name,cr.amount,cr.payment_method,cr.unallocated_advance,cr.status,cr.cancelled_at,cr.cancellation_reason,cba.account_name FROM customer_receipts cr JOIN customers c ON c.id=cr.customer_id JOIN cash_bank_accounts cba ON cba.id=cr.cash_bank_account_id ORDER BY cr.created_at DESC LIMIT 100`)
    ]);
    return NextResponse.json({ customers: customers.rows, accounts: accounts.rows, invoices: invoices.rows, receipts: receipts.rows });
  } catch (error) { return fail(error); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('receipts', 'create');
    const body = await req.json();
    if (!validDate(body.receiptDate)) throw new Error('Valid receipt date is required.');
    const amount = Number(body.amount);
    if (!body.customerId || !body.cashBankAccountId) throw new Error('Customer and Cash/Bank account are required.');
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Receipt amount must be greater than zero.');
    if (body.paymentMethod !== 'CASH' && body.paymentMethod !== 'BANK') throw new Error('Select Cash or Bank. Cheque receipts will be enabled with the cheque register.');
    if (body.manualAllocations !== undefined && !Array.isArray(body.manualAllocations)) throw new Error('Manual invoice allocations must be a list.');
    const result = await postCustomerReceipt(pool, {
      receiptDate: body.receiptDate,
      customerId: body.customerId,
      amount,
      paymentMethod: body.paymentMethod,
      cashBankAccountId: body.cashBankAccountId,
      specificInvoiceId: body.specificInvoiceId || undefined,
      manualAllocations: Array.isArray(body.manualAllocations) ? body.manualAllocations.map((a: any) => ({ invoiceId: String(a.invoiceId || ''), amount: Number(a.amount) })) : undefined,
      referenceNumber: String(body.referenceNumber || '').trim() || undefined,
      remarks: String(body.remarks || '').trim() || undefined,
      userId: user.userId,
    });
    return NextResponse.json({ receipt: result }, { status: 201 });
  } catch (error) { return fail(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
