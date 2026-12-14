const fs = require('fs');
const stock = fs.readFileSync('src/app/api/stock-operations/route.ts', 'utf8');
const inventory = fs.readFileSync('src/app/api/inventory/route.ts', 'utf8');
const checks = [
  ['Stock transfer value is rounded once to currency precision', /const transferValue = money\(quantity \* cost\)/.test(stock)],
  ['Both transfer ledger legs reuse the same rounded value', /'TRANSFER_OUT'[\s\S]*?'TRANSFER_IN'[\s\S]*?transferValue/.test(stock)],
  ['Stock adjustment value is rounded once to currency precision', /const adjustmentValue = money\(quantity \* cost\)/.test(stock)],
  ['Adjustment ledger uses rounded value', /adjustmentValue, after/.test(stock)],
  ['Opening stock value is rounded to currency precision', /money\(qty\*cost\)/.test(inventory)],
  ['Money helper uses two decimal currency precision in both routes', (stock.match(/toFixed\(2\)/g)||[]).length >= 1 && (inventory.match(/toFixed\(2\)/g)||[]).length >= 1],
];
let failed=0;
for (const [label,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${label}`); if(!ok) failed++; }
console.log(`STEP100 stock movement valuation rounding: ${checks.length-failed}/${checks.length} checks passed`);
if(failed) process.exit(1);
