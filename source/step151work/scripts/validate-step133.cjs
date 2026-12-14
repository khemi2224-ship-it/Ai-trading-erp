const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const purchase = read('src/app/api/purchases/route.ts');
const returns = read('src/app/api/purchase-returns/route.ts');
const schema = read('schema.sql');
const migration = read('migrations/045_purchase_return_historical_cost.sql');
const checks = [
  ['purchase posting stores the effective discounted unit cost', /gross_amount,unit_cost_at_purchase\).*VALUES\([^;]*\$7\)/s.test(purchase) && /item\.amount,effectiveRate/.test(purchase)],
  ['purchase return values inventory at original purchase cost', /unit_cost_at_purchase/.test(returns) && /original\.unit_cost_at_purchase/.test(returns)],
  ['purchase return no longer uses current average cost for returned valuation', !/SELECT avg_cost_rate FROM products/.test(returns)],
  ['base schema includes original purchase cost', /unit_cost_at_purchase NUMERIC\(15,4\)/.test(schema)],
  ['migration adds and backfills original cost', /ADD COLUMN IF NOT EXISTS unit_cost_at_purchase/.test(migration) && /UPDATE public\.purchase_invoice_items/.test(migration)],
  ['migration is safe to re-run for constraint', /IF NOT EXISTS \(SELECT 1 FROM pg_constraint/.test(migration)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`${checks.length - failed}/${checks.length} STEP133 checks passed`);
if (failed) process.exit(1);
