const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const service = fs.readFileSync(path.join(root, 'src/services/reports.service.ts'), 'utf8');
const checks = [
  ['DSR date scope includes approved settlement returns', /ssl\.returned_goods_val > 0 OR ssl\.damaged_goods_val > 0[\s\S]*?ss\.status = 'APPROVED' AND ss\.dispatch_date = \$1::date/.test(service)],
  ['Approved settlement return values are read from settlement lines', /ssl\.returned_goods_val AS return_amount/.test(service)],
  ['Settlement returns are linked to original sales invoice', /ssl\.sales_invoice_id AS original_invoice_id/.test(service)],
  ['Only approved settlements contribute returns', /WHERE ss\.status = 'APPROVED' AND ss\.dispatch_date = \$1::date AND ssl\.returned_goods_val > 0/.test(service)],
  ['Standalone posted sales returns remain included', /FROM sales_returns sr\s+WHERE sr\.status = 'POSTED' AND sr\.return_date = \$1::date/.test(service)],
  ['Both return sources are aggregated per invoice', /GROUP BY return_rows\.original_invoice_id/.test(service)],
  ['DSR net still deducts returns, damage and discount', /SUM\(i\.sale_amount\)-SUM\(COALESCE\(r\.return_amount,0\)\)-SUM\(COALESCE\(d\.damage_amount,0\)\)-SUM\(i\.discount_amount\)/.test(service)],
  ['Pending or rejected settlements cannot contribute returns', /ss\.status = 'APPROVED'/.test(service) && !/ss\.status\s*<>\s*'REJECTED'/.test(service)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP87 DSR settlement-return integration: ${checks.length - failed}/${checks.length} checks passed`);
process.exitCode = failed ? 1 : 0;
