const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const service = fs.readFileSync(path.join(root, 'src/services/reports.service.ts'), 'utf8');
const settlement = fs.readFileSync(path.join(root, 'src/services/salesmanSettlement.service.ts'), 'utf8');
const checks = [
  ['DSR includes approved salesman damage when selecting dispatch date', /ss\.status = 'APPROVED' AND ss\.dispatch_date = \$1::date/.test(service)],
  ['DSR selects damage values from salesman settlement lines', /ssl\.damaged_goods_val AS damage_amount/.test(service)],
  ['DSR joins damage to the original sales invoice', /ssl\.sales_invoice_id AS original_invoice_id/.test(service)],
  ['DSR still includes standalone posted damage entries', /de\.status = 'POSTED' AND de\.damage_date = \$1::date/.test(service)],
  ['Pending salesman settlements are excluded from DSR', /ss\.status = 'APPROVED'/.test(service)],
  ['Settlement approval is the status transition used by posting service', /status = 'APPROVED', approved_by/.test(settlement)],
  ['Damage remains a minus component in DSR net calculation', /SUM\(i\.sale_amount\)-SUM\(COALESCE\(r\.return_amount,0\)\)-SUM\(COALESCE\(d\.damage_amount,0\)\)-SUM\(i\.discount_amount\)/.test(service)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP86 DSR damage integration: ${checks.length - failed}/${checks.length} checks passed`);
process.exitCode = failed ? 1 : 0;
