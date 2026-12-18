const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const checks = [
  ['STEP212 sales read requires view permission', 'src/app/api/sales/route.ts', /requirePermission\('sales',\s*'view'\)/],
  ['STEP213 sales posting requires create permission', 'src/app/api/sales/route.ts', /requirePermission\('sales',\s*'create'\)/],
  ['STEP214 purchase read requires view permission', 'src/app/api/purchases/route.ts', /requirePermission\('purchases',\s*'view'\)/],
  ['STEP215 purchase posting requires create permission', 'src/app/api/purchases/route.ts', /requirePermission\('purchases',\s*'create'\)/],
  ['STEP216 customer master read is permission-gated', 'src/app/api/customers/route.ts', /requirePermission\('customers',\s*'view'\)/],
  ['STEP217 customer master write is permission-gated', 'src/app/api/customers/route.ts', /requirePermission\('customers',\s*'create'\)/],
  ['STEP218 vendor master write is permission-gated', 'src/app/api/vendors/route.ts', /requirePermission\('vendors',\s*'create'\)/],
  ['STEP219 receipt write is permission-gated', 'src/app/api/customer-receipts/route.ts', /requirePermission\('receipts',\s*'create'\)/],
  ['STEP220 supplier payment write is permission-gated', 'src/app/api/vendor-payments/route.ts', /requirePermission\('payments',\s*'create'\)/],
  ['STEP221 cheque write is permission-gated', 'src/app/api/cheques/route.ts', /requirePermission\('cheques',\s*'create'\)/],
  ['STEP222 salesman settlement read permission exists', 'src/app/api/salesman-settlements/route.ts', /requirePermission\('salesman-settlements',\s*'view'\)/],
  ['STEP223 salesman settlement create permission exists', 'src/app/api/salesman-settlements/route.ts', /requirePermission\('salesman-settlements',\s*'create'\)/],
  ['STEP224 salesman settlement approval permission exists', 'src/app/api/salesman-settlements/route.ts', /requirePermission\('salesman-settlements',\s*'approve'\)/],
  ['STEP225 expense creation permission exists', 'src/app/api/expenses/route.ts', /requirePermission\('expenses',\s*'create'\)/],
  ['STEP226 cash closing creation permission exists', 'src/app/api/daily-cash-closing/route.ts', /requirePermission\('daily-cash-closing',\s*'create'\)/],
  ['STEP227 cash adjustment request permission exists', 'src/app/api/cash-adjustments/route.ts', /requirePermission\('cash-adjustments',\s*'create'\)/],
  ['STEP228 cash adjustment approval permission exists', 'src/app/api/cash-adjustments/route.ts', /requirePermission\('cash-adjustments',\s*'approve'\)/],
  ['STEP229 staff master creation permission exists', 'src/app/api/staff/route.ts', /requirePermission\(kind\.module,\s*'create'\)/],
  ['STEP230 user management is Super Admin restricted', 'src/app/api/users/route.ts', /roleCode !== 'SUPER_ADMIN'/],
  ['STEP231 audit review decisions require approve permission', 'src/app/api/audit-exceptions/reviews/route.ts', /requirePermission\('audit',\s*'approve'\)/],
  ['STEP232 sales validates real invoice date', 'src/app/api/sales/route.ts', /validDate\(body\.invoiceDate\)/],
  ['STEP233 purchase validates real purchase date', 'src/app/api/purchases/route.ts', /validDate\(body\.purchaseDate\)/],
  ['STEP234 sales validates two-decimal money', 'src/app/api/sales/route.ts', /validMoney\(discount\).*validMoney\(paid\)/s],
  ['STEP235 purchase validates two-decimal money', 'src/app/api/purchases/route.ts', /validMoney\(discount\).*validMoney\(paid\)/s],
  ['STEP236 salesman settlement validates cents', 'src/app/api/salesman-settlements/route.ts', /every\(validMoney\)/],
  ['STEP237 salesman settlement caps invoice line count', 'src/app/api/salesman-settlements/route.ts', /lines\.length > 500/],
  ['STEP238 salesman settlement date order is validated', 'src/app/api/salesman-settlements/route.ts', /dispatchDate > body\.settlementDate/],
  ['STEP239 salesman settlement rounds aggregate totals', 'src/app/api/salesman-settlements/route.ts', /collectedTotal = Number\(\(collectedTotal \+ line\.collected\)\.toFixed\(2\)\)/],
  ['STEP240 journal voucher has a line count ceiling', 'src/app/api/journal-vouchers/route.ts', /b\.lines\.length>100/],
  ['STEP241 journal voucher rejects unbalanced totals', 'src/app/api/journal-vouchers/route.ts', /Math\.abs\(debit-credit\)>0\.005/],
  ['STEP242 sales uses transaction wrapper', 'src/app/api/sales/route.ts', /withTransaction\(async client/],
  ['STEP243 purchase uses transaction wrapper', 'src/app/api/purchases/route.ts', /withTransaction\(async client/],
  ['STEP244 customer receipt service begins transaction', 'src/services/customerReceipt.service.ts', /BEGIN/],
  ['STEP245 customer receipt service commits transaction', 'src/services/customerReceipt.service.ts', /COMMIT/],
  ['STEP246 customer receipt service rolls back on error', 'src/services/customerReceipt.service.ts', /ROLLBACK/],
  ['STEP247 vendor payment service begins transaction', 'src/services/vendorPayment.service.ts', /BEGIN/],
  ['STEP248 vendor payment service commits transaction', 'src/services/vendorPayment.service.ts', /COMMIT/],
  ['STEP249 vendor payment service rolls back on error', 'src/services/vendorPayment.service.ts', /ROLLBACK/],
  ['STEP250 expense posts journal', 'src/app/api/expenses/route.ts', /postJournalEntry\(/],
  ['STEP251 daily cash closing locks account row', 'src/app/api/daily-cash-closing/route.ts', /FOR UPDATE/],
  ['STEP252 daily cash closing persists physical count', 'src/app/api/daily-cash-closing/route.ts', /physical_cash/],
  ['STEP253 cash adjustment approval posts journal', 'src/app/api/cash-adjustments/route.ts', /postJournalEntry\(/],
  ['STEP254 cash adjustment approval records cash-bank transaction', 'src/app/api/cash-adjustments/route.ts', /INSERT INTO cash_bank_transactions/],
  ['STEP255 cheque state changes are transaction-wrapped', 'src/app/api/cheques/route.ts', /BEGIN/],
  ['STEP256 cheque state change history is persisted', 'src/app/api/cheques/route.ts', /INSERT INTO cheque_status_history/],
  ['STEP257 cheque transition policy is enforced', 'src/app/api/cheques/route.ts', /transitions\[row\.direction\]/],
  ['STEP258 cash adjustment request rejects duplicate closing request', 'src/app/api/cash-adjustments/route.ts', /An adjustment request already exists/],
  ['STEP259 cash adjustment approval rejects already-decided requests', 'src/app/api/cash-adjustments/route.ts', /r\.status!=='PENDING'/],
  ['STEP260 inventory route requires permission', 'src/app/api/inventory/route.ts', /requirePermission\('inventory'/],
  ['STEP261 stock operation rejects invalid quantity precision', 'src/app/api/stock-operations/route.ts', /hasAtMostDecimals\(quantity, 4\)/],
  ['STEP262 stock operation locks product rows', 'src/app/api/stock-operations/route.ts', /SELECT avg_cost_rate FROM products WHERE id=\$1 AND is_active=TRUE FOR UPDATE/],
  ['STEP263 damage write-off cannot exceed damaged stock', 'src/app/api/damage-stock/route.ts', /Write-off exceeds damaged stock/],
  ['STEP264 damage write-off posts stock ledger movement', 'src/app/api/damage-stock/route.ts', /DAMAGE_OUT/],
  ['STEP265 damage write-off posts GL journal', 'src/app/api/damage-stock/route.ts', /postJournalEntry\(/],
  ['STEP266 sales return requires original invoice', 'src/app/api/sales-returns/route.ts', /original invoice/],
  ['STEP267 purchase return requires original invoice', 'src/app/api/purchase-returns/route.ts', /original purchase invoice/],
  ['STEP268 DSR endpoint is permission-gated', 'src/app/api/reports/dsr/route.ts', /requirePermission\('dsr',\s*'view'\)/],
  ['STEP269 ageing endpoint restricts party type', 'src/app/api/reports/ageing/route.ts', /party!=='CUSTOMER'&&party!=='VENDOR'/],
  ['STEP270 Profit & Loss endpoint is permission-gated', 'src/app/api/reports/profit-loss/route.ts', /requirePermission\('profit-loss',\s*'view'\)/],
  ['STEP271 session checks active user and session version', 'src/lib/auth.ts', /!rows\[0\]\.is_active \|\| rows\[0\]\.session_version !== payload\.sessionVersion/],
];
let failed = 0;
for (const [label, file, pattern] of checks) {
  const source = read(file);
  if (pattern.test(source)) console.log(`PASS ${label}`);
  else { failed++; console.error(`FAIL ${label}`); }
}
console.log(`STEP212-271 ERP control audit: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exit(1);
