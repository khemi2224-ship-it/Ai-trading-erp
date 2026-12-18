const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const settlement = fs.readFileSync(path.join(root, 'src/app/api/salesman-settlements/route.ts'), 'utf8');
const salesReturn = fs.readFileSync(path.join(root, 'src/app/api/sales-returns/route.ts'), 'utf8');
const checks = [
  ['Salesman settlement checks for already-posted formal returns', /SELECT DISTINCT original_invoice_id FROM sales_returns[\s\S]*?status = 'POSTED'/.test(settlement)],
  ['Only settlement lines with returned value trigger formal-return guard', /lines\.filter\(\(x: any\) => x\.returned > 0\)/.test(settlement)],
  ['Formal return guard runs inside invoice-locked transaction', /FOR UPDATE[\s\S]*?const returnInvoiceIds[\s\S]*?formalReturns/.test(settlement)],
  ['Formal sales return checks existing non-rejected settlement returns', /ssl\.returned_goods_val > 0 AND ss\.status <> 'REJECTED'/.test(salesReturn)],
  ['Formal return guard identifies the conflicting settlement', /settlement_number[\s\S]*?Do not post the same return again/.test(salesReturn)],
  ['Rejected settlements do not block a later formal return', /ss\.status <> 'REJECTED'/.test(salesReturn)],
  ['Both workflows retain transaction-scoped invoice locking', /WHERE id=\$1 FOR UPDATE/.test(salesReturn) && /FOR UPDATE/.test(settlement)],
  ['DSR continues to include approved settlement return amounts', /ssl\.returned_goods_val AS return_amount/.test(fs.readFileSync(path.join(root, 'src/services/reports.service.ts'), 'utf8'))],
  ['DSR still deducts return, damage and discount from net', /SUM\(i\.sale_amount\)-SUM\(COALESCE\(r\.return_amount,0\)\)-SUM\(COALESCE\(d\.damage_amount,0\)\)-SUM\(i\.discount_amount\)/.test(fs.readFileSync(path.join(root, 'src/services/reports.service.ts'), 'utf8'))],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP88 duplicate-return guard: ${checks.length - failed}/${checks.length} checks passed`);
process.exitCode = failed ? 1 : 0;
