const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const salesApi = read('src/app/api/sales-returns/route.ts');
const purchaseApi = read('src/app/api/purchase-returns/route.ts');
const salesUi = read('src/components/SalesReturnsManager.tsx');
const purchaseUi = read('src/components/PurchaseReturnsManager.tsx');
const checks = [
  ['sales return selector aggregates repeated invoice product rows', /SUM\(sii\.quantity\).*sold_quantity/.test(salesApi) && /GROUP BY sii\.sales_invoice_id,sii\.product_id/.test(salesApi)],
  ['sales return selector exposes invoice discount factor', /discount_factor/.test(salesApi) && /si\.net_amount\/si\.gross_amount/.test(salesApi)],
  ['sales return estimate uses net discounted rate', /p\.discount_factor/.test(salesUi) && /Net Rate/.test(salesUi)],
  ['purchase return selector aggregates repeated invoice product rows', /SUM\(pii\.quantity\).*purchased_quantity/.test(purchaseApi) && /GROUP BY pii\.purchase_invoice_id,pii\.product_id/.test(purchaseApi)],
  ['purchase return selector reads invoice totals from purchase header', /pi\.net_amount AS net_amount,pi\.gross_amount AS gross_amount/.test(purchaseApi)],
  ['purchase return estimate displays discounted net rate', /p\.net_amount/.test(purchaseUi) && /Net Rate/.test(purchaseUi)],
  ['both return selectors exclude non-posted source invoices', /WHERE si\.status='POSTED'/.test(salesApi) && /WHERE pi\.status='POSTED' GROUP BY/.test(purchaseApi)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`${checks.length - failed}/${checks.length} STEP134 checks passed`);
if (failed) process.exit(1);
