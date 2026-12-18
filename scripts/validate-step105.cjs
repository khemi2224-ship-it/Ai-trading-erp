const fs = require('fs');
const purchase = fs.readFileSync('src/app/api/purchases/route.ts', 'utf8');
const sales = fs.readFileSync('src/app/api/sales/route.ts', 'utf8');
const stock = fs.readFileSync('src/app/api/stock-operations/route.ts', 'utf8');
const inventory = fs.readFileSync('src/app/api/inventory/route.ts', 'utf8');
const checks = [
  ['Purchase locks all selected products in deterministic UUID order', /FROM products WHERE id=ANY\(\$1::uuid\[\]\) AND is_active ORDER BY id FOR UPDATE/.test(purchase)],
  ['Sales locks all selected products in deterministic UUID order', /FROM products WHERE id=ANY\(\$1::uuid\[\]\) AND is_active ORDER BY id FOR UPDATE/.test(sales)],
  ['Purchase acquires product locks before inventory valuation', purchase.indexOf('ORDER BY id FOR UPDATE') < purchase.indexOf('const globalStockRes')],
  ['Sales acquires product locks before reading stock and cost', sales.indexOf('ORDER BY id FOR UPDATE') < sales.indexOf('const stock = await client.query')],
  ['Purchase product lock query still validates every requested product', /products\.rows\.length !== productIds\.length/.test(purchase)],
  ['Sales product lock query still validates every requested product', /productsResult\.rows\.length !== productIds\.length/.test(sales)],
  ['Stock transfers retain deterministic product lock ordering', /\[\.\.\.combined\.entries\(\)\]\.sort\(\(\[a\], \[b\]\) => a\.localeCompare\(b\)\)/.test(stock)],
  ['Opening stock still serializes average-cost updates', /SELECT id,avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/.test(inventory)],
  ['Purchase and sales posting remain transactional', /withTransaction\(async client/.test(purchase) && /withTransaction\(async client/.test(sales)],
  ['Purchase average-cost valuation remains based on global warehouse stock', /SUM\(qty_saleable \+ qty_damaged\)/.test(purchase)],
  ['Sale COGS remains captured from locked product cost', /avg_cost_rate/.test(sales) && /unit_cost_at_sale/.test(sales)],
  ['No user-facing invoice line ordering is changed by lock ordering', !/items\.sort\(/.test(purchase) && !/items\.sort\(/.test(sales)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP105: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
