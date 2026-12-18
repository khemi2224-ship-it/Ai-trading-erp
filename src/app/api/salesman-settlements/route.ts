import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { nextDocNumber } from '@/lib/accounting';
import { approveSalesmanSettlement } from '@/services/salesmanSettlement.service';

function fail(error: unknown) { const status = error instanceof AuthError ? error.status : 400; return NextResponse.json({ error: error instanceof Error ? error.message : 'Salesman settlement failed.' }, { status }); }
function validDate(v: unknown): v is string { if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(`${v}T00:00:00Z`); return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === v; }
function validMoney(v: number): boolean { return Number.isFinite(v) && Math.abs(v * 100 - Math.round(v * 100)) < 1e-8; }

async function GETImpl() {
  try {
    await requirePermission('salesman-settlements', 'view');
    const [staff, accounts, invoices, settlements] = await Promise.all([
      pool.query(`SELECT id,code,full_name FROM salesmen WHERE is_active ORDER BY full_name`),
      pool.query(`SELECT id,account_name,account_type,current_balance FROM cash_bank_accounts WHERE is_active ORDER BY account_type,account_name`),
      pool.query(`SELECT si.id,si.invoice_number,si.invoice_date,si.salesman_id,si.vehicle_id,si.customer_id,si.net_amount,c.customer_name,v.registration_number FROM sales_invoices si JOIN customers c ON c.id=si.customer_id LEFT JOIN vehicles v ON v.id=si.vehicle_id WHERE si.status='POSTED' AND si.salesman_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM salesman_settlement_lines ssl JOIN salesman_settlements ss ON ss.id=ssl.settlement_id WHERE ssl.sales_invoice_id=si.id AND ss.status <> 'REJECTED') ORDER BY si.invoice_date DESC,si.created_at DESC LIMIT 500`),
      pool.query(`SELECT ss.*,s.full_name AS salesman_name,v.registration_number,cba.account_name FROM salesman_settlements ss JOIN salesmen s ON s.id=ss.salesman_id JOIN vehicles v ON v.id=ss.vehicle_id LEFT JOIN cash_bank_accounts cba ON cba.id=ss.cash_bank_account_id ORDER BY ss.created_at DESC LIMIT 100`)
    ]);
    return NextResponse.json({ salesmen: staff.rows, accounts: accounts.rows, invoices: invoices.rows, settlements: settlements.rows });
  } catch (e) { return fail(e); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const body = await req.json();
    if (body.action === 'approve') {
      const user = await requirePermission('salesman-settlements', 'approve');
      if (!body.id) throw new Error('Settlement ID is required.');
      await approveSalesmanSettlement(pool, String(body.id), user.userId);
      return NextResponse.json({ message: 'Salesman settlement approved and posted.' });
    }
    const user = await requirePermission('salesman-settlements', 'create');
    if (!validDate(body.dispatchDate) || !validDate(body.settlementDate)) throw new Error('Valid dispatch and settlement dates are required.');
    if (body.dispatchDate > body.settlementDate) throw new Error('Settlement date cannot be earlier than the dispatch date.');
    if (!body.salesmanId || !body.vehicleId || !Array.isArray(body.lines) || body.lines.length === 0) throw new Error('Salesman, vehicle and at least one invoice are required.');
    if (body.lines.length > 500) throw new Error('A salesman settlement cannot contain more than 500 invoices.');
    const lines = body.lines.map((x: any) => ({ invoiceId: String(x.invoiceId || ''), collected: Number(x.collected || 0), returned: Number(x.returned || 0), damaged: Number(x.damaged || 0), remarks: String(x.remarks || '').trim() }));
    if (lines.some((x: any) => !x.invoiceId || ![x.collected,x.returned,x.damaged].every(validMoney) || x.collected < 0 || x.returned < 0 || x.damaged < 0)) throw new Error('Collected, returned and damaged values must be non-negative amounts with at most two decimal places.');
    if (new Set(lines.map((x: any) => x.invoiceId)).size !== lines.length) throw new Error('An invoice can only be added once to a settlement.');
    const result = await withTransaction(async client => {
      const ids = lines.map((x: any) => x.invoiceId);
      const { rows: inv } = await client.query(`SELECT id,customer_id,net_amount,salesman_id,vehicle_id FROM sales_invoices WHERE id=ANY($1::uuid[]) AND status='POSTED' FOR UPDATE`, [ids]);
      if (inv.length !== lines.length || inv.some((x: any) => x.salesman_id !== body.salesmanId || x.vehicle_id !== body.vehicleId)) throw new Error('Every invoice must belong to the selected salesman and vehicle.');
      // An invoice may be reconciled only once unless its earlier settlement was rejected.
      const alreadySettled = await client.query(
        `SELECT ssl.sales_invoice_id, ss.settlement_number, ss.status
           FROM salesman_settlement_lines ssl
           JOIN salesman_settlements ss ON ss.id = ssl.settlement_id
          WHERE ssl.sales_invoice_id = ANY($1::uuid[]) AND ss.status <> 'REJECTED'
          FOR UPDATE OF ss`, [ids]
      );
      if (alreadySettled.rows.length) {
        const refs = alreadySettled.rows.map((x: any) => `${x.settlement_number} (${x.status})`).join(', ');
        throw new Error(`One or more invoices already exist in a non-rejected settlement: ${refs}.`);
      }
      // A value-only settlement return cannot be reconciled to product quantities.
      // Prevent the same invoice from also receiving a formal stock return.
      const returnInvoiceIds = lines.filter((x: any) => x.returned > 0).map((x: any) => x.invoiceId);
      if (returnInvoiceIds.length) {
        const formalReturns = await client.query(
          `SELECT DISTINCT original_invoice_id FROM sales_returns
            WHERE original_invoice_id = ANY($1::uuid[]) AND status = 'POSTED'`,
          [returnInvoiceIds]
        );
        if (formalReturns.rows.length) throw new Error('A formal Sales Return is already posted for one or more selected invoices. Do not enter the same invoice return again in a salesman settlement.');
      }
      const byId = new Map(inv.map((x: any) => [x.id,x]));
      let invoiceTotal=0, collectedTotal=0, returnedTotal=0, damagedTotal=0;
      const calculated = lines.map((line: any) => {
        const invoice: any = byId.get(line.invoiceId); const value=Number(invoice.net_amount);
        if (line.returned + line.damaged > value) throw new Error('Return and damage cannot exceed invoice value.');
        invoiceTotal = Number((invoiceTotal + value).toFixed(2));
        collectedTotal = Number((collectedTotal + line.collected).toFixed(2));
        returnedTotal = Number((returnedTotal + line.returned).toFixed(2));
        damagedTotal = Number((damagedTotal + line.damaged).toFixed(2));
        return { ...line, invoice, value };
      });
      const expected = Number((invoiceTotal-returnedTotal-damagedTotal).toFixed(2));
      const shortage = Number(Math.max(0,expected-collectedTotal).toFixed(2));
      const extra = Number(Math.max(0,collectedTotal-expected).toFixed(2));
      const accountId = body.cashBankAccountId || null;
      if (collectedTotal > 0 && !accountId) throw new Error('Select the Cash/Bank account where salesman deposited the collected amount.');
      if (accountId) { const a=await client.query(`SELECT id FROM cash_bank_accounts WHERE id=$1 AND is_active=TRUE`,[accountId]); if(!a.rows.length) throw new Error('Cash/Bank account is missing or inactive.'); }
      const number = await nextDocNumber(client,'SALESMAN_SETTLEMENT');
      const { rows: head } = await client.query(`INSERT INTO salesman_settlements(settlement_number,dispatch_date,settlement_date,salesman_id,vehicle_id,cash_bank_account_id,total_invoice_value,total_payment_collected,total_returned_goods,total_damaged_goods,shortage_amount,extra_collection_amount,remarks,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id,settlement_number`,[number,body.dispatchDate,body.settlementDate,body.salesmanId,body.vehicleId,accountId,invoiceTotal,collectedTotal,returnedTotal,damagedTotal,shortage,extra,String(body.remarks||'').trim()||null,user.userId]);
      for (const x of calculated) await client.query(`INSERT INTO salesman_settlement_lines(settlement_id,sales_invoice_id,customer_id,invoice_value,payment_collected,returned_goods_val,damaged_goods_val,remarks) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,[head[0].id,x.invoice.id,x.invoice.customer_id,x.value,x.collected,x.returned,x.damaged,x.remarks||null]);
      return { ...head[0], invoiceTotal, collectedTotal, returnedTotal, damagedTotal, shortage, extra, status:'PENDING' };
    });
    return NextResponse.json({ settlement: result }, { status: 201 });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
