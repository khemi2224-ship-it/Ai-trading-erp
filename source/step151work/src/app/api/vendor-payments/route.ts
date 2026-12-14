import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { postVendorPayment } from '@/services/vendorPayment.service';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Supplier payment request failed.' }, { status });
}
function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

async function GETImpl() {
  try {
    await requirePermission('payments', 'view');
    const [vendors, accounts, bills, payments] = await Promise.all([
      pool.query(`SELECT id,vendor_code,vendor_name,advance_balance FROM vendors WHERE is_active ORDER BY vendor_name`),
      pool.query(`SELECT id,account_name,account_type,current_balance FROM cash_bank_accounts WHERE is_active ORDER BY account_type,account_name`),
      pool.query(`SELECT pi.id,pi.purchase_number,pi.purchase_date,pi.net_amount,pi.paid_amount,pi.credited_amount,v.id AS vendor_id,v.vendor_name FROM purchase_invoices pi JOIN vendors v ON v.id=pi.vendor_id WHERE pi.status='POSTED' AND pi.net_amount-pi.paid_amount-pi.credited_amount>0 ORDER BY pi.purchase_date,pi.created_at`),
      pool.query(`SELECT vp.id,vp.payment_number,vp.payment_date,v.vendor_name,vp.amount,vp.payment_method,vp.unallocated_advance,vp.status,vp.cancelled_at,vp.cancellation_reason,cba.account_name FROM vendor_payments vp JOIN vendors v ON v.id=vp.vendor_id JOIN cash_bank_accounts cba ON cba.id=vp.cash_bank_account_id ORDER BY vp.created_at DESC LIMIT 100`)
    ]);
    return NextResponse.json({ vendors: vendors.rows, accounts: accounts.rows, bills: bills.rows, payments: payments.rows });
  } catch (error) { return fail(error); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('payments', 'create');
    const body = await req.json();
    if (!validDate(body.paymentDate)) throw new Error('Valid payment date is required.');
    const amount = Number(body.amount);
    if (!body.vendorId || !body.cashBankAccountId) throw new Error('Supplier and Cash/Bank account are required.');
    if (body.manualAllocations !== undefined && !Array.isArray(body.manualAllocations)) throw new Error('Manual bill allocations must be a list.');
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Payment amount must be greater than zero.');
    const paymentMethod = body.paymentMethod;
    if (paymentMethod !== 'CASH' && paymentMethod !== 'BANK') throw new Error('Select Cash or Bank. Cheque payments will be enabled with the cheque register.');
    const result = await postVendorPayment(pool, {
      paymentDate: body.paymentDate,
      vendorId: body.vendorId,
      amount,
      paymentMethod,
      cashBankAccountId: body.cashBankAccountId,
      specificPurchaseId: body.specificPurchaseId || undefined,
      manualAllocations: Array.isArray(body.manualAllocations) ? body.manualAllocations.map((a: any) => ({ invoiceId: String(a.invoiceId || ''), amount: Number(a.amount) })) : undefined,
      referenceNumber: String(body.referenceNumber || '').trim() || undefined,
      remarks: String(body.remarks || '').trim() || undefined,
      userId: user.userId,
    });
    return NextResponse.json({ payment: result }, { status: 201 });
  } catch (error) { return fail(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
