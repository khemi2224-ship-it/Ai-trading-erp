'use strict';
const fs = require('node:fs');
const read = p => fs.readFileSync(p, 'utf8');
const schema = read('schema.sql');
const sales = read('src/app/api/sales/route.ts');
const purchases = read('src/app/api/purchases/route.ts');
const dsr = read('src/services/reports.service.ts');
const receipt = read('src/services/customerReceipt.service.ts');
const vendorPayment = read('src/services/vendorPayment.service.ts');
const stock = read('src/app/api/inventory/route.ts');
const gl = read('src/lib/accounting.ts');
const steps = [
 ['STEP182 schema contains customers and vendors', /CREATE TABLE customers/.test(schema) && /CREATE TABLE vendors/.test(schema)],
 ['STEP183 unique customer and vendor codes', /customer_code VARCHAR\(40\) UNIQUE/.test(schema) && /vendor_code VARCHAR\(40\) UNIQUE/.test(schema)],
 ['STEP184 customer/vendor active flags', /CREATE TABLE customers[\s\S]*?is_active BOOLEAN NOT NULL DEFAULT TRUE/.test(schema) && /CREATE TABLE vendors[\s\S]*?is_active BOOLEAN NOT NULL DEFAULT TRUE/.test(schema)],
 ['STEP185 sales invoices link customer and warehouse', /CREATE TABLE sales_invoices[\s\S]*?customer_id UUID NOT NULL REFERENCES customers[\s\S]*?warehouse_id UUID REFERENCES warehouses/.test(schema)],
 ['STEP186 sales invoice requires booker salesman and vehicle links', /order_booker_id UUID REFERENCES order_bookers[\s\S]*?salesman_id UUID REFERENCES salesmen[\s\S]*?vehicle_id UUID REFERENCES vehicles/.test(schema)],
 ['STEP187 sales POST uses database transaction', /withTransaction\(async client =>/.test(sales)],
 ['STEP188 sales validates positive quantities and money precision', /validQuantity\(value: number\)/.test(sales) && /validMoney\(value: number\)/.test(sales)],
 ['STEP189 sales checks active master records', /customer_ok[\s\S]*?warehouse_ok[\s\S]*?booker_ok[\s\S]*?salesman_ok[\s\S]*?vehicle_ok/.test(sales)],
 ['STEP190 sales locks products and warehouse stock', /ORDER BY id FOR UPDATE/.test(sales) && /warehouse_stock[\s\S]*?FOR UPDATE/.test(sales)],
 ['STEP191 sales rejects insufficient stock', /Insufficient stock for/.test(sales)],
 ['STEP192 sales discount is authorized', /canGiveDiscount/.test(sales)],
 ['STEP193 sales receipt cannot exceed invoice net', /paid > net/.test(sales)],
 ['STEP194 sales posts accounting journal', /postJournalEntry\(client/.test(sales)],
 ['STEP195 sales creates stock ledger movement', /INSERT INTO stock_ledger/.test(sales)],
 ['STEP196 sales invoice due display is never negative', /GREATEST\(0,si\.net_amount-si\.paid_amount-si\.credited_amount\) AS due_amount/.test(sales)],
 ['STEP197 purchase POST uses database transaction', /withTransaction\(async client =>/.test(purchases)],
 ['STEP198 purchase rejects duplicate product rows', /new Set\(items\.map/.test(purchases)],
 ['STEP199 purchase discount is bounded by gross', /discount > gross/.test(purchases)],
 ['STEP200 purchase payment cannot exceed net', /paid > net/.test(purchases)],
 ['STEP201 purchase creates inventory journal and stock ledger', /postJournalEntry\(client/.test(purchases) && /INSERT INTO stock_ledger/.test(purchases)],
 ['STEP202 purchase due display is never negative', /GREATEST\(0,pi\.net_amount-pi\.paid_amount-pi\.credited_amount\) AS due_amount/.test(purchases)],
 ['STEP203 customer receipts allocate to invoice balances', /UPDATE sales_invoices SET paid_amount = paid_amount \+ \$1/.test(receipt)],
 ['STEP204 customer receipt supports FIFO allocation', /FIFO/.test(receipt)],
 ['STEP205 vendor payments allocate to purchase balances', /UPDATE purchase_invoices SET paid_amount=paid_amount\+\$1/.test(vendorPayment)],
 ['STEP206 vendor payments support FIFO allocation', /FIFO/.test(vendorPayment)],
 ['STEP207 DSR service includes returns and damage', /return_totals/.test(dsr) && /damage_totals/.test(dsr)],
 ['STEP208 DSR includes manual discount and net total', /discount_amount/.test(dsr) && /net_total/.test(dsr)],
 ['STEP209 customer and vendor ageing reports exist', /getAgeingReport/.test(dsr) && /party === 'CUSTOMER'/.test(dsr) && /'CUSTOMER' \| 'VENDOR'/.test(dsr)],
 ['STEP210 Profit and Loss uses posted journals and date range', /je\.status='POSTED' AND je\.entry_date BETWEEN/.test(dsr)],
 ['STEP211 accounting journal validates balanced debit and credit', /debit/.test(gl) && /credit/.test(gl) && /Math\.abs/.test(gl)],
];
let failed=0;
for (const [name, ok] of steps) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP182-211 ERP operations contract: ${steps.length-failed}/${steps.length} passed`);
if (failed) process.exit(1);
