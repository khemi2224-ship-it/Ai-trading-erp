const fs = require('fs');
const stock = fs.readFileSync('src/app/api/stock-operations/route.ts', 'utf8');
const purchase = fs.readFileSync('src/app/api/purchases/route.ts', 'utf8');
const inventory = fs.readFileSync('src/app/api/inventory/route.ts', 'utf8');
const checks = [
  ['Transfers lock the product row before reading average cost', /SELECT avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/.test(stock)],
  ['Stock adjustments lock the product row before reading average cost', (stock.match(/SELECT avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/g)||[]).length === 2],
  ['Transfer product locks are acquired in deterministic product-ID order', /\[\.\.\.combined\.entries\(\)\]\.sort\(\(\[a\], \[b\]\) => a\.localeCompare\(b\)\)/.test(stock)],
  ['Purchase valuation already locks selected product rows', /FROM products WHERE id=ANY\(\$1::uuid\[\]\) AND is_active ORDER BY id FOR UPDATE/.test(purchase)],
  ['Opening-stock valuation already locks its product row', /SELECT id,avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/.test(inventory)],
  ['Transfer cost is captured once from the locked average cost', /const cost = Number\(product\.rows\[0\]\.avg_cost_rate \|\| 0\)/.test(stock)],
  ['Both transfer ledger legs share the same unit cost and total value', /'TRANSFER_OUT'[\s\S]*?'TRANSFER_IN'[\s\S]*?\[txDate, productId, fromId, -quantity, cost, transferValue/.test(stock)],
  ['Adjustment uses the locked average cost when no explicit cost is entered', /const oldAverageCost = Number\(p\.rows\[0\]\.avg_cost_rate \|\| 0\)/.test(stock) && /const cost = unitCostInput \|\| oldAverageCost/.test(stock)],
  ['Transfer and adjustment remain inside database transactions', (stock.match(/withTransaction\(async client/g)||[]).length === 2],
  ['Stock quantity precision validation remains enforced', /hasAtMostDecimals\(quantity, 4\)/.test(stock)],
  ['Currency value rounding remains centralized', /const transferValue = money\(quantity \* cost\)/.test(stock) && /const adjustmentValue = money\(quantity \* cost\)/.test(stock)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP104: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
