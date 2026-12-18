import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { nextDocNumber, postJournalEntry } from '@/lib/accounting';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Sales request failed.' }, { status });
}
function validMoney(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
}
function validQuantity(value: number): boolean {
  return Number.isFinite(value) && value > 0 && Math.abs(value * 10000 - Math.round(value * 10000)) < 1e-7;
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

async function GETImpl() {
  try {
    await requirePermission('sales', 'view');
    const [customers, products, warehouses, bookers, salesmen, vehicles, accounts, invoices] = await Promise.all([
      pool.query(`SELECT id,customer_code,customer_name FROM customers WHERE is_active ORDER BY customer_name`),
      pool.query(`SELECT p.id,p.product_code,p.product_name,p.unit_id,u.name AS unit_name,p.sale_rate,p.avg_cost_rate FROM products p JOIN units u ON u.id=p.unit_id WHERE p.is_active ORDER BY p.product_name`),
      pool.query(`SELECT id,code,name FROM warehouses WHERE is_active ORDER BY name`),
      pool.query(`SELECT id,code,full_name FROM order_bookers WHERE is_active ORDER BY full_name`),
      pool.query(`SELECT id,code,full_name FROM salesmen WHERE is_active ORDER BY full_name`),
      pool.query(`SELECT id,registration_number,vehicle_name,driver_name FROM vehicles WHERE is_active ORDER BY registration_number`),
      pool.query(`SELECT id,account_name,account_type,current_balance FROM cash_bank_accounts WHERE is_active ORDER BY account_type,account_name`),
      pool.query(`SELECT si.id,si.invoice_number,si.invoice_date,si.net_amount,si.paid_amount,si.credited_amount,GREATEST(0,si.net_amount-si.paid_amount-si.credited_amount) AS due_amount,c.customer_name,ob.full_name AS order_booker,sm.full_name AS salesman,v.registration_number AS vehicle FROM sales_invoices si JOIN customers c ON c.id=si.customer_id LEFT JOIN order_bookers ob ON ob.id=si.order_booker_id LEFT JOIN salesmen sm ON sm.id=si.salesman_id LEFT JOIN vehicles v ON v.id=si.vehicle_id WHERE si.status='POSTED' ORDER BY si.created_at DESC LIMIT 100`)
    ]);
    return NextResponse.json({ customers: customers.rows, products: products.rows, warehouses: warehouses.rows, orderBookers: bookers.rows, salesmen: salesmen.rows, vehicles: vehicles.rows, accounts: accounts.rows, invoices: invoices.rows });
  } catch (e) { return fail(e); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('sales', 'create');
    const body = await req.json();
    if (!validDate(body.invoiceDate)) throw new Error('Valid invoice date is required.');
    if (!body.customerId || !body.warehouseId || !body.orderBookerId || !body.salesmanId || !body.vehicleId) throw new Error('Customer, warehouse, Order Booker, Salesman and Vehicle are all required.');
    if (!Array.isArray(body.items) || body.items.length < 1) throw new Error('At least one invoice item is required.');
    const discount = Number(body.discount || 0);
    const paid = Number(body.paidAmount || 0);
    if (!validMoney(discount) || discount < 0 || !validMoney(paid) || paid < 0) throw new Error('Discount and received amount must be non-negative amounts with at most two decimal places.');
    const cleanItems = body.items.map((item: any) => ({ productId: String(item.productId || ''), quantity: Number(item.quantity), rate: Number(item.rate) }));
    if (cleanItems.some((i: any) => !i.productId || !validQuantity(i.quantity) || !validMoney(i.rate) || i.rate < 0)) throw new Error('Each item needs a product, a positive quantity with at most four decimal places, and a non-negative rate with at most two decimal places.');
    const remarks = String(body.remarks || '').trim() || null;

    const result = await withTransaction(async client => {
      const activeChecks = await client.query(
        `SELECT (SELECT count(*) FROM customers WHERE id=$1 AND is_active) AS customer_ok,
                (SELECT count(*) FROM warehouses WHERE id=$2 AND is_active) AS warehouse_ok,
                (SELECT count(*) FROM order_bookers WHERE id=$3 AND is_active) AS booker_ok,
                (SELECT count(*) FROM salesmen WHERE id=$4 AND is_active) AS salesman_ok,
                (SELECT count(*) FROM vehicles WHERE id=$5 AND is_active) AS vehicle_ok`,
        [body.customerId, body.warehouseId, body.orderBookerId, body.salesmanId, body.vehicleId]
      );
      if (Object.values(activeChecks.rows[0]).some(v => Number(v) !== 1)) throw new Error('One or more selected master records are inactive or invalid.');

      const productIds = [...new Set(cleanItems.map((i: any) => i.productId))];
      const productsResult = await client.query(
        `SELECT id,product_code,product_name,unit_id,sale_rate,avg_cost_rate FROM products WHERE id=ANY($1::uuid[]) AND is_active ORDER BY id FOR UPDATE`, [productIds]
      );
      if (productsResult.rows.length !== productIds.length) throw new Error('A selected product is missing or inactive.');
      const productMap = new Map(productsResult.rows.map(p => [p.id, p]));
      let gross = 0;
      let totalCost = 0;
      const calculated = cleanItems.map((item: any) => {
        const p = productMap.get(item.productId);
        const lineGross = Number((item.quantity * item.rate).toFixed(2));
        const unitCost = Number(p.avg_cost_rate);
        const lineCost = Number((item.quantity * unitCost).toFixed(2));
        gross += lineGross;
        totalCost += lineCost;
        return { ...item, product: p, gross: lineGross, unitCost, lineCost };
      });
      gross = Number(gross.toFixed(2));
      totalCost = Number(totalCost.toFixed(2));
      if (discount > gross) throw new Error('Discount cannot be greater than gross amount.');
      if (discount > 0 && user.roleCode !== 'SUPER_ADMIN' && !user.canGiveDiscount) throw new Error('Your user account is not authorized to give a discount.');
      const net = Number((gross - discount).toFixed(2));
      if (paid > net) throw new Error('Received amount cannot be greater than invoice net amount.');
      const due = Number((net - paid).toFixed(2));
      if (net <= 0) throw new Error('Invoice net amount must be greater than zero.');

      let account: any = null;
      if (paid > 0) {
        if (!body.cashBankAccountId) throw new Error('Select the Cash/Bank account receiving the payment.');
        const accountResult = await client.query(`SELECT id,account_name,account_type,gl_account_id FROM cash_bank_accounts WHERE id=$1 AND is_active FOR UPDATE`, [body.cashBankAccountId]);
        if (!accountResult.rows.length) throw new Error('Selected Cash/Bank account is inactive or unavailable.');
        account = accountResult.rows[0];
      }

      const invoiceNumber = await nextDocNumber(client, 'SALES_INVOICE');
      const paymentType = paid === 0 ? 'CREDIT' : due > 0 ? 'MIXED' : account.account_type === 'BANK' ? 'BANK' : 'CASH';
      const invoiceResult = await client.query(
        `INSERT INTO sales_invoices(invoice_number,invoice_date,customer_id,warehouse_id,order_booker_id,salesman_id,vehicle_id,gross_amount,manual_discount,net_amount,paid_amount,initial_paid_amount,credited_amount,payment_type,cash_bank_account_id,remarks,created_by)
         VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11,0,$12,$13,$14,$15) RETURNING id,invoice_number`,
        [invoiceNumber,body.invoiceDate,body.customerId,body.warehouseId,body.orderBookerId,body.salesmanId,body.vehicleId,gross,discount,net,paid,paymentType,account?.id ?? null,remarks,user.userId]
      );
      const invoiceId = invoiceResult.rows[0].id;
      const journalLines: any[] = [];
      if (paid > 0) journalLines.push({ glAccountId: account.gl_account_id, debit: paid, credit: 0, partyType: 'CASH_BANK', partyId: account.id, memo: 'Sales invoice receipt' });
      if (due > 0) journalLines.push({ glCode: '1100', debit: due, credit: 0, partyType: 'CUSTOMER', partyId: body.customerId, memo: 'Customer receivable' });
      if (net > 0) journalLines.push({ glCode: '4000', debit: 0, credit: net, memo: 'Sales revenue' });
      if (totalCost > 0) {
        journalLines.push({ glCode: '5000', debit: totalCost, credit: 0, memo: 'Cost of goods sold' });
        journalLines.push({ glCode: '1200', debit: 0, credit: totalCost, memo: 'Saleable inventory reduction' });
      }
      const journalId = await postJournalEntry(client, { entryDate: body.invoiceDate, sourceType: 'SALES_INVOICE', sourceId: invoiceId, description: `Sales Invoice ${invoiceNumber}`, createdBy: user.userId, lines: journalLines });
      await client.query(`UPDATE sales_invoices SET journal_id=$2 WHERE id=$1`, [invoiceId,journalId]);

      for (const item of calculated) {
        const stock = await client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2 FOR UPDATE`, [item.productId,body.warehouseId]);
        const available = stock.rows.length ? Number(stock.rows[0].qty_saleable) : 0;
        if (available < item.quantity) throw new Error(`Insufficient stock for ${item.product.product_name}. Available: ${available}`);
        const balance = Number((available - item.quantity).toFixed(4));
        await client.query(`UPDATE warehouse_stock SET qty_saleable=$3 WHERE product_id=$1 AND warehouse_id=$2`, [item.productId,body.warehouseId,balance]);
        await client.query(`INSERT INTO sales_invoice_items(sales_invoice_id,product_id,unit_id,quantity,rate,gross_amount,unit_cost_at_sale) VALUES($1,$2,$3,$4,$5,$6,$7)`, [invoiceId,item.productId,item.product.unit_id,item.quantity,item.rate,item.gross,item.unitCost]);
        await client.query(`INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by) VALUES($1,$2,$3,'SALE_OUT',$4,FALSE,$5,$6,$7,'SALES_INVOICE',$8,$9,$10)`, [body.invoiceDate,item.productId,body.warehouseId,-item.quantity,item.unitCost,item.lineCost,balance,invoiceId,`Invoice ${invoiceNumber}`,user.userId]);
      }
      if (paid > 0) {
        const txType = account.account_type === 'BANK' ? 'BANK_RECEIPT' : 'CASH_RECEIPT';
        await client.query(`INSERT INTO cash_bank_transactions(tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by) VALUES($1,$2,$3,$4,$5,$6,'SALES_INVOICE',$7,$8,$9)`, [body.invoiceDate,txType,account.id,paid,invoiceNumber,`Receipt against ${invoiceNumber}`,invoiceId,journalId,user.userId]);
        await client.query(`UPDATE cash_bank_accounts SET current_balance=current_balance+$2 WHERE id=$1`, [account.id,paid]);
      }
      return { id: invoiceId, invoiceNumber, grossAmount: gross, discount, netAmount: net, paidAmount: paid, dueAmount: due, journalId };
    });
    return NextResponse.json({ invoice: result }, { status: 201 });
  } catch (e) { return fail(e); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
