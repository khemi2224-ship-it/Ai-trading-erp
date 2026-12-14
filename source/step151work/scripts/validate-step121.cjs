const fs=require('fs');
const schema=fs.readFileSync('schema.sql','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const tableNames=[...schema.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z_][a-z0-9_]*)/gi)].map(x=>x[1].toLowerCase());
const tableSet=new Set(tableNames);
const fkTargets=[...schema.matchAll(/REFERENCES\s+([a-z_][a-z0-9_]*)\s*\(/gi)].map(x=>x[1].toLowerCase());
const indexes=[...schema.matchAll(/CREATE\s+(?:UNIQUE\s+)?INDEX\s+([a-z_][a-z0-9_]*)\s+ON\s+([a-z_][a-z0-9_]*)\s*\(([^)]*)\)/gi)];
const cases=[
 ['Schema defines company, identity and permissions tables',['company_settings','roles','users','user_permissions'].every(x=>tableSet.has(x))],
 ['Core party and staff masters exist',['customers','vendors','order_bookers','salesmen','vehicles'].every(x=>tableSet.has(x))],
 ['Inventory and warehouse masters exist',['products','warehouses','warehouse_stock','stock_ledger'].every(x=>tableSet.has(x))],
 ['Sales and sales return header/detail tables exist',['sales_invoices','sales_invoice_items','sales_returns','sales_return_items'].every(x=>tableSet.has(x))],
 ['Purchase and purchase return header/detail tables exist',['purchase_invoices','purchase_invoice_items','purchase_returns','purchase_return_items'].every(x=>tableSet.has(x))],
 ['Receipts, payments and allocation tables exist',['customer_receipts','customer_payment_allocations','vendor_payments','vendor_payment_allocations'].every(x=>tableSet.has(x))],
 ['Accounting core tables exist',['chart_of_accounts','journal_entries','journal_lines','cash_bank_accounts','cash_bank_transactions'].every(x=>tableSet.has(x))],
 ['Every declared FK target is a defined table',fkTargets.length>0&&fkTargets.every(x=>tableSet.has(x))],
 ['Sales invoices reference customer and dispatch masters',/customer_id\s+UUID\s+NOT NULL REFERENCES customers\(id\)/.test(schema)&&/order_booker_id UUID REFERENCES order_bookers\(id\)/.test(schema)&&/salesman_id UUID REFERENCES salesmen\(id\)/.test(schema)&&/vehicle_id UUID REFERENCES vehicles\(id\)/.test(schema)],
 ['Invoice detail rows cascade only from their invoice headers',/sales_invoice_id UUID NOT NULL REFERENCES sales_invoices\(id\) ON DELETE CASCADE/.test(schema)&&/purchase_invoice_id UUID NOT NULL REFERENCES purchase_invoices\(id\) ON DELETE CASCADE/.test(schema)],
 ['Stock ledger protects product and warehouse references',/product_id UUID NOT NULL REFERENCES products\(id\)/.test(schema)&&/warehouse_id UUID NOT NULL REFERENCES warehouses\(id\)/.test(schema)],
 ['Journal lines protect journal and account references',/journal_id UUID NOT NULL REFERENCES journal_entries\(id\) ON DELETE RESTRICT/.test(schema)&&/gl_account_id INT NOT NULL REFERENCES chart_of_accounts\(id\)/.test(schema)],
 ['Customer allocation links receipt, customer and invoice',/customer_receipt_id UUID NOT NULL REFERENCES customer_receipts\(id\)/.test(schema)&&/sales_invoice_id UUID NOT NULL REFERENCES sales_invoices\(id\)/.test(schema)],
 ['Vendor allocation links payment, vendor and purchase bill',/vendor_payment_id UUID NOT NULL REFERENCES vendor_payments\(id\)/.test(schema)&&/purchase_invoice_id UUID NOT NULL REFERENCES purchase_invoices\(id\)/.test(schema)],
 ['Active customer allocations have duplicate protection',/uq_active_customer_alloc[\s\S]*?WHERE is_reversed = FALSE/.test(schema)],
 ['Active vendor allocations have duplicate protection',/uq_active_vendor_alloc[\s\S]*?WHERE is_reversed = FALSE/.test(schema)],
 ['Stock ledger has product/warehouse/date lookup index',indexes.some(x=>x[2]==='stock_ledger'&&x[3].replace(/\s/g,'').startsWith('product_id,warehouse_id,tx_date'))],
 ['Sales customer/date and order-booker/date indexes exist',indexes.some(x=>x[2]==='sales_invoices'&&x[3].replace(/\s/g,'').startsWith('customer_id,invoice_date'))&&indexes.some(x=>x[2]==='sales_invoices'&&x[3].replace(/\s/g,'').startsWith('order_booker_id,invoice_date'))],
 ['Financial amounts use fixed precision NUMERIC types',/NUMERIC\(15,2\)/.test(schema)&&/NUMERIC\(15,4\)/.test(schema)],
 ['Critical quantities and amounts include non-negative/positive checks',/qty_saleable NUMERIC\(15,4\) NOT NULL DEFAULT 0 CHECK \(qty_saleable >= 0\)/.test(schema)&&/amount NUMERIC\(15,2\) NOT NULL CHECK \(amount > 0\)/.test(schema)],
 ['Journal debit and credit values cannot be negative',/debit NUMERIC\(15,2\) NOT NULL DEFAULT 0 CHECK \(debit >= 0\)/.test(schema)&&/credit NUMERIC\(15,2\) NOT NULL DEFAULT 0 CHECK \(credit >= 0\)/.test(schema)],
 ['Unique document identifiers are defined for major records',/invoice_number VARCHAR\(40\) UNIQUE NOT NULL/.test(schema)&&/receipt_number VARCHAR\(40\) UNIQUE NOT NULL/.test(schema)&&/payment_number VARCHAR\(40\) UNIQUE NOT NULL/.test(schema)],
 ['Schema migration command is configured',typeof pkg.scripts?.['db:migrate']==='string'],
 ['Consolidated validation includes STEP120',pkg.scripts?.['validate:consolidated']?.includes('validate-step120.cjs')],
];
let fail=0; for(const [name,ok] of cases){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)fail++;}
console.log(`STEP121: ${cases.length-fail}/${cases.length} schema integrity static checks passed`); if(fail)process.exit(1);
