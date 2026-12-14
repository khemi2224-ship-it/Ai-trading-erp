const fs = require('fs');
const path = require('path');
const purchase = fs.readFileSync(path.join(__dirname, '../src/app/api/purchases/route.ts'), 'utf8');
const inventory = fs.readFileSync(path.join(__dirname, '../src/app/api/inventory/route.ts'), 'utf8');
const sales = fs.readFileSync(path.join(__dirname, '../src/app/api/sales/route.ts'), 'utf8');
const salesReturns = fs.readFileSync(path.join(__dirname, '../src/app/api/sales-returns/route.ts'), 'utf8');
const reports = fs.readFileSync(path.join(__dirname, '../src/services/reports.service.ts'), 'utf8');
const checks = [
  ['Purchase weighted-average quantity includes saleable and damaged stock', /SUM\(qty_saleable \+ qty_damaged\)/.test(purchase)],
  ['Purchase weighted-average cost uses the discounted net line value', /oldGlobalQty \* oldCost \+ netLineAmount/.test(purchase)],
  ['Purchase weighted-average denominator includes incoming quantity', /oldGlobalQty \+ item\.quantity/.test(purchase)],
  ['Purchase stock posting remains transactionally grouped', /withTransaction\(async client[\s\S]*?PURCHASE_INVOICE[\s\S]*?stock_ledger/.test(purchase)],
  ['Opening stock locks the product row before valuation', /SELECT id,avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/.test(inventory)],
  ['Opening stock valuation includes existing saleable and damaged stock', /SUM\(qty_saleable \+ qty_damaged\)/.test(inventory)],
  ['Opening stock weighted average uses entered quantity and unit cost', /oldGlobalQty \* oldCost \+ qty \* cost/.test(inventory)],
  ['Opening stock writes the updated product average cost', /UPDATE products SET avg_cost_rate=\$2,updated_at=NOW\(\) WHERE id=\$1/.test(inventory)],
  ['Opening stock average-cost update is inside its database transaction', /withTransaction\(async client[\s\S]*?newAvgCost[\s\S]*?UPDATE products SET avg_cost_rate/.test(inventory)],
  ['Sales snapshots average unit cost on each invoice line', /unit_cost_at_sale/.test(sales) && /item\.unitCost/.test(sales)],
  ['Sales journal posts COGS and reduces inventory by the same total', /glCode: '5000', debit: totalCost/.test(sales) && /glCode: '1200', debit: 0, credit: totalCost/.test(sales)],
  ['Sales returns reverse the original sale-time COGS, not current cost', /sii\.unit_cost_at_sale/.test(salesReturns) && /Reverse cost of goods sold/.test(salesReturns)],
  ['Profit and Loss validates date range and filters posted revenue/expense journals', /if \(from > to\)/.test(reports) && /je\.status='POSTED' AND je\.entry_date BETWEEN/.test(reports) && /coa\.account_type IN \('REVENUE','EXPENSE'\)/.test(reports)],
  ['Profit and Loss derives net profit from income less expenses', /formatCents\(incomeCents-expenseCents\)/.test(reports) && /const toCents = \(value: unknown\): bigint/.test(reports)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP103: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
