const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const route = fs.readFileSync(path.join(root,'src/app/api/inventory/reconciliation/route.ts'),'utf8');
const checks = [
  ['inventory view permission', /requirePermission\('inventory', 'view'\)/.test(route)],
  ['date range validation', /validDate\(from\).*validDate\(to\)/s.test(route)],
  ['ledger saleable aggregate', /SUM\(qty_change\) FILTER \(WHERE is_damaged=FALSE\)/.test(route)],
  ['ledger damaged aggregate', /SUM\(qty_change\) FILTER \(WHERE is_damaged=TRUE\)/.test(route)],
  ['warehouse stock comparison', /FROM keys k[\s\S]*LEFT JOIN warehouse_stock/.test(route)],
  ['missing ledger rows treated as zero', /COALESCE\(l\.ledger_saleable,0\)/.test(route)],
  ['saleable difference reported', /saleable_difference/.test(route)],
  ['damaged difference reported', /damaged_difference/.test(route)],
  ['valuation differences reported', /saleable_value_difference/.test(route) && /damaged_value_difference/.test(route)],
  ['product and warehouse filters', /p\.id=\$3::uuid/.test(route) && /w\.id=\$4::uuid/.test(route)],
  ['empty filters normalized to null', /get\('productId'\) \|\| null/.test(route) && /get\('warehouseId'\) \|\| null/.test(route)],
  ['reconciliation quantity threshold', /ABS\(COALESCE\(ws\.qty_saleable,0\)-COALESCE\(l\.ledger_saleable,0\)\)<0\.00005/.test(route)],
  ['summary exception counts', /exceptions/.test(route) && /is_reconciled/.test(route)],
  ['period activity counted separately', /period_rows/.test(route) && /period_movement_value/.test(route)],
  ['safe error response', /Unable to reconcile inventory ledger/.test(route)],
];
let failed=0;
for (const [name,ok] of checks) { console.log((ok?'PASS':'FAIL')+' '+name); if(!ok) failed++; }
console.log(`STEP112: ${checks.length-failed}/${checks.length} passed`);
if(failed) process.exit(1);
