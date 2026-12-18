const fs = require('fs');
const sales = fs.readFileSync('src/app/api/sales/route.ts', 'utf8');
const checks = [
  ['Sales calculates each invoice line COGS rounded to currency precision', /const lineCost = Number\(\(item\.quantity \* unitCost\)\.toFixed\(2\)\)/.test(sales)],
  ['Sales COGS journal total is accumulated from rounded line costs', /totalCost \+= lineCost/.test(sales)],
  ['Calculated sales lines retain their exact posted line cost', /return \{ \.\.\.item, product: p, gross: lineGross, unitCost, lineCost \}/.test(sales)],
  ['Stock ledger uses the same line cost value as the COGS roll-up', /item\.lineCost,balance,invoiceId/.test(sales)],
  ['Sales journal posts the same total COGS accumulated from line costs', /if \(totalCost > 0\)[\s\S]*?debit: totalCost[\s\S]*?credit: totalCost/.test(sales)],
  ['Line cost is computed inside the product-locked transaction', /productsResult[\s\S]*?FOR UPDATE[\s\S]*?const lineCost/.test(sales)],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`STEP99 sales COGS and stock-ledger rounding consistency: ${checks.length-failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
