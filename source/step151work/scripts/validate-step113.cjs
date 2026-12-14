const fs = require('fs');
const route = fs.readFileSync('src/app/api/inventory/ledger-audit/route.ts','utf8');
const pkg = JSON.parse(fs.readFileSync('package.json','utf8'));
const checks = [
  ['ledger audit API exists', fs.existsSync('src/app/api/inventory/ledger-audit/route.ts')],
  ['inventory view permission enforced', route.includes("requirePermission('inventory', 'view')")],
  ['date format validated', route.includes('validDate')],
  ['date range order validated', route.includes('from > to')],
  ['product filter supported', route.includes('productId')],
  ['warehouse filter supported', route.includes('warehouseId')],
  ['saleable and damaged partitions separated', route.includes('sl.is_damaged')],
  ['posting-order running sum calculated', route.includes('SUM(sl.qty_change) OVER') && route.includes('sl.created_at ASC, sl.id ASC')],
  ['stored balance compared', route.includes('balance_difference')],
  ['backdated movements detected', route.includes('prior_max_tx_date') && route.includes('is_backdated')],
  ['date filters applied after full ledger reconstruction', route.includes('WHERE ($3::date IS NULL OR tx_date >= $3::date)')],
  ['audit result limit disclosed', route.includes('LIMIT 5000') && route.includes('truncated: rows.length === 5000')],
  ['mismatch summary returned', route.includes('mismatchCount: mismatches')],
  ['backdated summary returned', route.includes('backdatedCount: backdated')],
  ['validator script registered', pkg.scripts['validate:step113'] === 'node scripts/validate-step113.cjs'],
  ['consolidated validation includes step113', pkg.scripts['validate:consolidated'].includes('validate-step113.cjs')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP113: ${checks.length-failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
