const fs = require('fs');
const stock = fs.readFileSync('src/app/api/stock-operations/route.ts', 'utf8');
const inventory = fs.readFileSync('src/app/api/inventory/route.ts', 'utf8');
const purchase = fs.readFileSync('src/app/api/purchases/route.ts', 'utf8');
const checks = [
  ['Adjustment IN reads existing global stock across every warehouse', /SUM\(qty_saleable \+ qty_damaged\).*FROM warehouse_stock WHERE product_id=\$1/.test(stock)],
  ['Adjustment IN uses the locked product average cost as its prior cost', /SELECT avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/.test(stock) && /oldAverageCost = Number\(p\.rows\[0\]\.avg_cost_rate/.test(stock)],
  ['Adjustment IN calculates a quantity-weighted average cost', /oldGlobalQty \* oldAverageCost \+ quantity \* cost/.test(stock) && /oldGlobalQty \+ quantity/.test(stock)],
  ['Adjustment IN rounds stored average cost to four decimals', /toFixed\(4\)/.test(stock)],
  ['Adjustment IN updates product average cost inside the transaction', /if \(type === 'IN'\) await client\.query\(`UPDATE products SET avg_cost_rate=\$2/.test(stock) && /withTransaction\(async client/.test(stock)],
  ['Adjustment OUT does not change product average cost', /type === 'IN' \? newAverageCost : oldAverageCost/.test(stock)],
  ['Adjustment ledger retains actual adjustment unit cost and value', /ADJUSTMENT_IN.*ADJUSTMENT_OUT/.test(stock) && /adjustmentValue/.test(stock)],
  ['Purchase weighted average still includes saleable and damaged stock', /SUM\(qty_saleable \+ qty_damaged\)/.test(purchase)],
  ['Opening stock weighted average remains globally calculated', /SUM\(qty_saleable \+ qty_damaged\)/.test(inventory)],
  ['Adjustment and ledger updates remain in one database transaction', /withTransaction\(async client/.test(stock) && /INSERT INTO stock_ledger/.test(stock)],
  ['Adjustment IN does not alter warehouse quantities outside the selected warehouse', /WHERE product_id=\$1 AND warehouse_id=\$2/.test(stock)],
  ['Existing deterministic transfer product lock ordering is preserved', /\[\.\.\.combined\.entries\(\)\]\.sort\(\(\[a\], \[b\]\) => a\.localeCompare\(b\)\)/.test(stock)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP106: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
