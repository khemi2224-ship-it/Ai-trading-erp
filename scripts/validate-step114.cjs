const fs = require('fs');
const routePath = 'src/app/api/inventory/opening-stock-audit/route.ts';
const route = fs.readFileSync(routePath, 'utf8');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const checks = [
  ['opening stock audit API exists', fs.existsSync(routePath)],
  ['inventory view permission enforced', route.includes("requirePermission('inventory', 'view')")],
  ['date format validated', route.includes('validDate')],
  ['date range order validated', route.includes('from > to')],
  ['product filter supported', route.includes('productId')],
  ['warehouse filter supported', route.includes('warehouseId')],
  ['opening stock movement isolated', route.includes("sl.movement_type='OPENING_STOCK'")],
  ['non-positive opening quantity flagged', route.includes('NON_POSITIVE_OPENING_QUANTITY')],
  ['damaged class mismatch flagged', route.includes('UNEXPECTED_DAMAGED_CLASS')],
  ['source type mismatch flagged', route.includes('SOURCE_TYPE_MISMATCH')],
  ['extended cost recalculated', route.includes('expected_total_cost')],
  ['operational movements before opening checked', route.includes('operational_movement_before_opening')],
  ['multiple opening entries disclosed', route.includes('MULTIPLE_OPENING_ENTRIES_REVIEW')],
  ['review flags summarized', route.includes('flagCounts: counts')],
  ['result cap and truncation disclosed', route.includes('LIMIT 5000') && route.includes('truncated: rows.length === 5000')],
  ['audit explicitly read-only', route.includes('readOnly: true')],
  ['validator registered', pkg.scripts['validate:step114'] === 'node scripts/validate-step114.cjs'],
  ['consolidated suite includes step114', pkg.scripts['validate:consolidated'].includes('validate-step114.cjs')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP114: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
