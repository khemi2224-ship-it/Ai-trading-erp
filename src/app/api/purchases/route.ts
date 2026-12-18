import { withRequestDatabaseMode } from '@/lib/database-mode-session';
import { NextRequest, NextResponse } from 'next/server';
import { pool, withTransaction } from '@/lib/db';
import { requirePermission, AuthError } from '@/lib/auth';
import { nextDocNumber, postJournalEntry } from '@/lib/accounting';

function fail(error: unknown) {
  const status = error instanceof AuthError ? error.status : 400;
  return NextResponse.json({ error: error instanceof Error ? error.message : 'Purchase request failed.' }, { status });
}
function validMoney(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
}
function validQuantity(value: number): boolean {
  return Number.isFinite(value) && value > 0 && Math.abs(value * 10000 - Math.round(value * 10000)) < 1e-7;
}

function validDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function GETImpl() {
  try {
    await requirePermission('purchases', 'view');
    const [vendors, products, warehouses, accounts, invoices] = await Promise.all([
      pool.query(`SELECT id,vendor_code,vendor_name FROM vendors WHERE is_active ORDER BY vendor_name`),
      pool.query(`SELECT p.id,p.product_code,p.product_name,p.unit_id,u.name AS unit_name,p.purchase_rate,p.avg_cost_rate FROM products p JOIN units u ON u.id=p.unit_id WHERE p.is_active ORDER BY p.product_name`),
      pool.query(`SELECT id,code,name FROM warehouses WHERE is_active ORDER BY name`),
      pool.query(`SELECT id,account_name,account_type,current_balance FROM cash_bank_accounts WHERE is_active ORDER BY account_type,account_name`),
      pool.query(`SELECT pi.id,pi.purchase_number,pi.purchase_date,pi.net_amount,pi.paid_amount,pi.credited_amount,GREATEST(0,pi.net_amount-pi.paid_amount-pi.credited_amount) AS due_amount,v.vendor_name,w.name AS warehouse_name FROM purchase_invoices pi JOIN vendors v ON v.id=pi.vendor_id LEFT JOIN warehouses w ON w.id=pi.warehouse_id WHERE pi.status='POSTED' ORDER BY pi.created_at DESC LIMIT 100`)
    ]);
    return NextResponse.json({ vendors: vendors.rows, products: products.rows, warehouses: warehouses.rows, accounts: accounts.rows, invoices: invoices.rows });
  } catch (error) { return fail(error); }
}

async function POSTImpl(req: NextRequest) {
  try {
    const user = await requirePermission('purchases', 'create');
    const body = await req.json();
    if (!validDate(body.purchaseDate)) throw new Error('Valid purchase date is required.');
    if (!body.vendorId || !body.warehouseId) throw new Error('Supplier and warehouse are required.');
    if (!Array.isArray(body.items) || body.items.length === 0) throw new Error('At least one purchase item is required.');
    const discount = Number(body.discount || 0);
    const paid = Number(body.paidAmount || 0);
    if (!validMoney(discount) || discount < 0 || !validMoney(paid) || paid < 0) throw new Error('Discount and paid amount must be non-negative amounts with at most two decimal places.');
    const items = body.items.map((item: any) => ({ productId: String(item.productId || ''), quantity: Number(item.quantity), rate: Number(item.rate) }));
    if (new Set(items.map((i: any) => i.productId)).size !== items.length) throw new Error('Please keep one row per product; combine quantities on the same product row.');
    if (items.some((i: any) => !i.productId || !validQuantity(i.quantity) || !validMoney(i.rate) || i.rate < 0)) throw new Error('Each item needs a product, a positive quantity with at most four decimal places, and a non-negative purchase rate with at most two decimal places.');
    const remarks = String(body.remarks || '').trim() || null;

    const result = await withTransaction(async client => {
      const master = await client.query(`SELECT (SELECT count(*) FROM vendors WHERE id=$1 AND is_active) AS vendor_ok,(SELECT count(*) FROM warehouses WHERE id=$2 AND is_active) AS warehouse_ok`, [body.vendorId, body.warehouseId]);
      if (Object.values(master.rows[0]).some(v => Number(v) !== 1)) throw new Error('Selected supplier or warehouse is inactive or invalid.');
      const productIds = [...new Set(items.map((i: any) => i.productId))];
      const products = await client.query(`SELECT id,product_code,product_name,unit_id,purchase_rate,avg_cost_rate FROM products WHERE id=ANY($1::uuid[]) AND is_active ORDER BY id FOR UPDATE`, [productIds]);
      if (products.rows.length !== productIds.length) throw new Error('A selected product is missing or inactive.');
      const byId = new Map(products.rows.map(p => [p.id, p]));
      const calculated = items.map((item: any) => ({ ...item, product: byId.get(item.productId), amount: Number((item.quantity * item.rate).toFixed(2)) }));
      const gross = Number(calculated.reduce((s: number, i: any) => s + i.amount, 0).toFixed(2));
      if (discount > gross) throw new Error('Discount cannot exceed gross purchase amount.');
      if (discount > 0 && user.roleCode !== 'SUPER_ADMIN' && !user.canGiveDiscount) throw new Error('Your user account is not authorized to give a discount.');
      const net = Number((gross - discount).toFixed(2));
      if (net <= 0) throw new Error('Purchase net amount must be greater than zero.');
      if (paid > net) throw new Error('Paid amount cannot exceed purchase net amount.');
      const due = Number((net - paid).toFixed(2));
      let account: any = null;
      if (paid > 0) {
        if (!body.cashBankAccountId) throw new Error('Select the Cash/Bank account used for payment.');
        const ar = await client.query(`SELECT id,account_name,account_type,gl_account_id,current_balance FROM cash_bank_accounts WHERE id=$1 AND is_active FOR UPDATE`, [body.cashBankAccountId]);
        if (!ar.rows.length) throw new Error('Selected Cash/Bank account is inactive or unavailable.');
        account = ar.rows[0];
        if (Number(account.current_balance) < paid) throw new Error('Insufficient balance in the selected Cash/Bank account for this purchase payment.');
      }
      const purchaseNumber = await nextDocNumber(client, 'PURCHASE_INVOICE');
      const paymentType = paid === 0 ? 'CREDIT' : due > 0 ? 'MIXED' : account.account_type === 'BANK' ? 'BANK' : 'CASH';
      const header = await client.query(`INSERT INTO purchase_invoices(purchase_number,purchase_date,vendor_id,warehouse_id,gross_amount,manual_discount,net_amount,paid_amount,initial_paid_amount,credited_amount,payment_type,cash_bank_account_id,remarks,created_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8,0,$9,$10,$11,$12) RETURNING id,purchase_number`, [purchaseNumber,body.purchaseDate,body.vendorId,body.warehouseId,gross,discount,net,paid,paymentType,account?.id ?? null,remarks,user.userId]);
      const purchaseId = header.rows[0].id;
      const lines: any[] = [];
      lines.push({ glCode: '1200', debit: net, credit: 0, memo: 'Inventory purchased' });
      if (paid > 0) lines.push({ glAccountId: account.gl_account_id, debit: 0, credit: paid, partyType: 'CASH_BANK', partyId: account.id, memo: 'Supplier payment at purchase' });
      if (due > 0) lines.push({ glCode: '2010', debit: 0, credit: due, partyType: 'VENDOR', partyId: body.vendorId, memo: 'Supplier payable' });
      const journalId = await postJournalEntry(client, { entryDate: body.purchaseDate, sourceType: 'PURCHASE_INVOICE', sourceId: purchaseId, description: `Purchase Invoice ${purchaseNumber}`, createdBy: user.userId, lines });
      await client.query(`UPDATE purchase_invoices SET journal_id=$2 WHERE id=$1`, [purchaseId,journalId]);

      let discountAllocated = 0;
      for (let index = 0; index < calculated.length; index++) {
        const item = calculated[index];
        const share = index === calculated.length - 1
          ? Number((discount - discountAllocated).toFixed(2))
          : gross > 0 ? Number((discount * item.amount / gross).toFixed(2)) : 0;
        discountAllocated = Number((discountAllocated + share).toFixed(2));
        const netLineAmount = Number((item.amount - share).toFixed(2));
        const effectiveRate = Number((netLineAmount / item.quantity).toFixed(4));
        const stockRes = await client.query(`SELECT qty_saleable FROM warehouse_stock WHERE product_id=$1 AND warehouse_id=$2 FOR UPDATE`, [item.productId,body.warehouseId]);
        const warehouseQty = stockRes.rows.length ? Number(stockRes.rows[0].qty_saleable) : 0;
        const globalStockRes = await client.query(`SELECT COALESCE(SUM(qty_saleable + qty_damaged),0) AS total_qty FROM warehouse_stock WHERE product_id=$1`, [item.productId]);
        const oldGlobalQty = Number(globalStockRes.rows[0].total_qty);
        const oldCost = Number(item.product.avg_cost_rate || 0);
        const newWarehouseQty = Number((warehouseQty + item.quantity).toFixed(4));
        const globalNewQty = oldGlobalQty + item.quantity;
        const newAvg = globalNewQty > 0 ? Number(((oldGlobalQty * oldCost + netLineAmount) / globalNewQty).toFixed(4)) : effectiveRate;
        await client.query(`INSERT INTO warehouse_stock(product_id,warehouse_id,qty_saleable,qty_damaged) VALUES($1,$2,$3,0) ON CONFLICT(product_id,warehouse_id) DO UPDATE SET qty_saleable=warehouse_stock.qty_saleable+EXCLUDED.qty_saleable`, [item.productId,body.warehouseId,item.quantity]);
        await client.query(`UPDATE products SET avg_cost_rate=$2,purchase_rate=$3,updated_at=NOW() WHERE id=$1`, [item.productId,newAvg,effectiveRate]);
        await client.query(`INSERT INTO purchase_invoice_items(purchase_invoice_id,product_id,unit_id,quantity,rate,gross_amount,unit_cost_at_purchase) VALUES($1,$2,$3,$4,$5,$6,$7)`, [purchaseId,item.productId,item.product.unit_id,item.quantity,item.rate,item.amount,effectiveRate]);
        await client.query(`INSERT INTO stock_ledger(tx_date,product_id,warehouse_id,movement_type,qty_change,is_damaged,unit_cost,total_cost,balance_after,source_type,source_id,remarks,created_by) VALUES($1,$2,$3,'PURCHASE_IN',$4,FALSE,$5,$6,$7,'PURCHASE_INVOICE',$8,$9,$10)`, [body.purchaseDate,item.productId,body.warehouseId,item.quantity,effectiveRate,netLineAmount,newWarehouseQty,purchaseId,`Purchase ${purchaseNumber}`,user.userId]);
      }
      if (paid > 0) {
        const txType = account.account_type === 'BANK' ? 'BANK_PAYMENT' : 'CASH_PAYMENT';
        await client.query(`INSERT INTO cash_bank_transactions(tx_date,tx_type,cash_bank_account_id,amount,reference_number,description,source_type,source_id,journal_id,created_by) VALUES($1,$2,$3,$4,$5,$6,'PURCHASE_INVOICE',$7,$8,$9)`, [body.purchaseDate,txType,account.id,paid,purchaseNumber,`Payment against ${purchaseNumber}`,purchaseId,journalId,user.userId]);
        const balanceUpdate = await client.query(`UPDATE cash_bank_accounts SET current_balance=current_balance-$2 WHERE id=$1 AND is_active=TRUE AND current_balance >= $2 RETURNING id`, [account.id,paid]);
        if (balanceUpdate.rowCount !== 1) throw new Error('Cash/Bank balance changed or is insufficient; purchase payment was not posted.');
      }
      return { id: purchaseId, purchaseNumber, grossAmount: gross, discount, netAmount: net, paidAmount: paid, dueAmount: due, journalId };
    });
    return NextResponse.json({ purchase: result }, { status: 201 });
  } catch (error) { return fail(error); }
}

export const GET = withRequestDatabaseMode(GETImpl);
export const POST = withRequestDatabaseMode(POSTImpl);
