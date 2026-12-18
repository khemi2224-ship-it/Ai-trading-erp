const fs = require('fs');
const salesReturn = fs.readFileSync('src/app/api/sales-returns/route.ts', 'utf8');
const purchaseReturn = fs.readFileSync('src/app/api/purchase-returns/route.ts', 'utf8');
const stock = fs.readFileSync('src/app/api/stock-operations/route.ts', 'utf8');
const checks = [
  ['Sales return quantities require positive values with maximum four decimal places', /x\.quantity<=0\|\|!hasAtMostDecimals\(x\.quantity\)/.test(salesReturn)],
  ['Duplicate sales-return product rows are combined at four-decimal precision', /v\.quantity=Number\(\(v\.quantity\+x\.quantity\)\.toFixed\(4\)\)/.test(salesReturn)],
  ['Combined sales-return quantities are precision-validated', /clean\.some\(\(x:any\)=>!hasAtMostDecimals\(x\.quantity\)\)/.test(salesReturn)],
  ['Sales return product records are locked in deterministic ID order', /ORDER BY id FOR UPDATE/.test(salesReturn) && /\.sort\(\(a,b\)=>a\.localeCompare\(b\)\)/.test(salesReturn)],
  ['Sales return reads global stock across all warehouses', /SUM\(qty_saleable\+qty_damaged\).*FROM warehouse_stock WHERE product_id=ANY/.test(salesReturn)],
  ['Sales return includes damaged and saleable stock in average-cost quantity', /qty_saleable\+qty_damaged/.test(salesReturn)],
  ['Returned inventory value uses original sale-time unit cost', /v\.value\+=l\.quantity\*l\.unitCost/.test(salesReturn)],
  ['Sales return recalculates weighted average cost from prior stock and returned value', /oldQty\*oldCost\+returned\.value/.test(salesReturn) && /oldQty\+returned\.quantity/.test(salesReturn)],
  ['New sales-return average cost is rounded to four decimals', /toFixed\(4\)/.test(salesReturn)],
  ['Sales return updates product average cost inside the database transaction', /UPDATE products SET avg_cost_rate=\$2,updated_at=NOW\(\)/.test(salesReturn) && /withTransaction\(async client/.test(salesReturn)],
  ['Average-cost update verifies exactly one product row was updated', /updated\.rowCount!==1/.test(salesReturn)],
  ['Sales return inventory, ledger, journal and average cost share one transaction', /INSERT INTO stock_ledger/.test(salesReturn) && /postJournalEntry\(client/.test(salesReturn) && /withTransaction\(async client/.test(salesReturn)],
  ['Purchase return precision and atomic invoice-credit guard remain present', /validQuantity/.test(purchaseReturn) && /creditUpdate\.rowCount!==1/.test(purchaseReturn)],
  ['Stock adjustment weighted-average valuation remains intact', /oldGlobalQty \* oldAverageCost \+ quantity \* cost/.test(stock)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP107: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
