const fs = require('fs');
const route = fs.readFileSync('src/app/api/purchase-returns/route.ts', 'utf8');
const purchase = fs.readFileSync('src/app/api/purchases/route.ts', 'utf8');
const checks = [
  ['Purchase return locks the original purchase invoice', /FROM purchase_invoices WHERE id=\$1 FOR UPDATE/.test(route)],
  ['Purchase return requires a posted invoice with a warehouse', /status!=='POSTED'\|\|!ir\.rows\[0\]\.warehouse_id/.test(route)],
  ['Purchase return validates positive finite gross amount', /!Number\.isFinite\(invoiceGross\)\|\|invoiceGross<=0/.test(route)],
  ['Purchase return validates finite net amount within gross amount', /!Number\.isFinite\(invoiceNet\)\|\|invoiceNet<0\|\|invoiceNet>invoiceGross/.test(route)],
  ['Return value uses original purchase net-to-gross discount factor', /grossLine\*invoiceNet\/invoiceGross/.test(route)],
  ['Returned quantity cannot exceed remaining purchased quantity', /x\.quantity>remaining\+1e-7/.test(route)],
  ['Returned quantity cannot exceed available saleable warehouse stock', /x\.quantity>available\+1e-7/.test(route)],
  ['Supplier credited amount and vendor journal use the same return total', /credited_amount=credited_amount\+\$1/.test(route) && /glCode:'2010',debit:total/.test(route)],
  ['Purchase return stock-out ledger records returned quantity', /'PURCHASE_RETURN_OUT'/.test(route) && /-l\.quantity/.test(route)],
  ['Purchase entry allocates manual discount across invoice lines', /discountAllocated/.test(purchase) && /netLineAmount/.test(purchase)],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`STEP90 purchase-return valuation: ${checks.length-failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
