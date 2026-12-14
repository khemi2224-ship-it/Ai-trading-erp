const fs = require('fs');
const route = fs.readFileSync('src/app/api/sales-returns/route.ts', 'utf8');
const checks = [
  ['Sales return locks original invoice before calculating credit ceiling', /SELECT id,invoice_number,customer_id,warehouse_id,status,gross_amount,net_amount,credited_amount FROM sales_invoices WHERE id=\$1 FOR UPDATE/.test(route)],
  ['Existing credited amount is read from the locked invoice', /credited_amount FROM sales_invoices WHERE id=\$1 FOR UPDATE/.test(route)],
  ['Existing credited amount and invoice net are validated', /alreadyCredited=Number\(inv\.credited_amount\|\|0\).*?invoiceNet=Number\(inv\.net_amount\).*?alreadyCredited>invoiceNet/.test(route)],
  ['Remaining creditable amount subtracts prior returns', /remainingCredit=Number\(\(invoiceNet-alreadyCredited\)\.toFixed\(2\)\)/.test(route)],
  ['New sales return cannot exceed remaining creditable amount', /total>remainingCredit\+0\.000001/.test(route)],
  ['Database update enforces credited amount ceiling atomically', /UPDATE sales_invoices SET credited_amount=credited_amount\+\$1 WHERE id=\$2 AND credited_amount\+\$1<=net_amount/.test(route)],
  ['Failed conditional credit update aborts transaction', /creditUpdate\.rowCount!==1/.test(route)],
  ['Return credit checks remain inside transaction callback', /withTransaction\(async client=>[\s\S]*?remainingCredit/.test(route)],
  ['Stock and journal posting remain after guarded credit update', /creditUpdate\.rowCount!==1[\s\S]*?INSERT INTO sales_return_items[\s\S]*?postJournalEntry/.test(route)],
];
let passed=0;
for (const [name, ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if(ok) passed++; }
console.log(`STEP92 sales return credit ceiling: ${passed}/${checks.length} checks passed`);
if(passed!==checks.length) process.exit(1);
