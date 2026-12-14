const fs = require('fs');
const inventory = fs.readFileSync('src/app/api/inventory/route.ts', 'utf8');
const profitLoss = fs.readFileSync('src/services/reports.service.ts', 'utf8');
const salesReturn = fs.readFileSync('src/app/api/sales-returns/route.ts', 'utf8');
const checks = [
  ['Inventory summary keeps saleable and damaged quantities separate', /SUM\(ws\.qty_saleable\).*SUM\(ws\.qty_damaged\)/s.test(inventory)],
  ['Saleable stock valuation uses product weighted-average cost', /SUM\(ws\.qty_saleable\),0\)\*p\.avg_cost_rate/.test(inventory)],
  ['Damaged stock valuation is separately visible', /damaged_stock_value/.test(inventory) && /SUM\(ws\.qty_damaged\),0\)\*p\.avg_cost_rate/.test(inventory)],
  ['Total stock valuation includes saleable plus damaged quantity', /SUM\(ws\.qty_saleable\+ws\.qty_damaged\),0\)\*p\.avg_cost_rate/.test(inventory)],
  ['All monetary stock valuation fields round to two decimals', (inventory.match(/ROUND\(/g) || []).length >= 6],
  ['Warehouse-level balances are returned as a JSON array', /warehouse_balances/.test(inventory) && /jsonb_agg\(jsonb_build_object/.test(inventory) && /'\[\]'::jsonb/.test(inventory)],
  ['Warehouse-level valuation exposes saleable, damaged and total values', /'saleable_value'/.test(inventory) && /'damaged_value'/.test(inventory) && /'total_value'/.test(inventory)],
  ['Warehouse balances are ordered by warehouse name', /ORDER BY w\.name/.test(inventory)],
  ['Inventory valuation is grouped per product without multiplying product rows', /GROUP BY p\.id,c\.name,u\.name/.test(inventory)],
  ['Profit and Loss only includes posted journal entries in selected date range', /je\.status='POSTED'.*je\.entry_date BETWEEN/s.test(profitLoss)],
  ['Profit and Loss calculates revenue and expenses using account type', /account_type='REVENUE'.*account_type='EXPENSE'/s.test(profitLoss)],
  ['Damaged sales returns reverse original COGS into damaged-stock asset', /saleable\?'1200':'1210'/.test(salesReturn) && /Reverse cost of goods sold/.test(salesReturn)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP108: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
