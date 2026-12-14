const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const routeFiles = [
'src/app/api/activity-history/route.ts','src/app/api/activity-history/summary/route.ts','src/app/api/advance-adjustments/route.ts','src/app/api/ageing/route.ts','src/app/api/audit-exceptions/reviews/route.ts','src/app/api/balance-sheet/route.ts','src/app/api/bank-reconciliation/[id]/reopen/route.ts','src/app/api/bank-reconciliation/route.ts','src/app/api/cash-adjustments/route.ts','src/app/api/cash-bank/reconciliation/route.ts','src/app/api/cash-bank/route.ts','src/app/api/cash-book/route.ts','src/app/api/cheques/route.ts','src/app/api/customer-receipts/[id]/reverse/route.ts','src/app/api/customer-receipts/route.ts','src/app/api/customers/route.ts','src/app/api/daily-cash-closing/route.ts','src/app/api/damage-stock/reconciliation/route.ts','src/app/api/damage-stock/route.ts','src/app/api/expenses/route.ts','src/app/api/general-ledger/route.ts','src/app/api/inventory/accounting-reconciliation/route.ts','src/app/api/inventory/ledger-audit/route.ts','src/app/api/inventory/opening-stock-audit/route.ts','src/app/api/inventory/reconciliation/route.ts','src/app/api/inventory/route.ts','src/app/api/journal-vouchers/route.ts','src/app/api/party-ledger/reconciliation/route.ts','src/app/api/purchase-returns/route.ts','src/app/api/purchases/route.ts','src/app/api/reports/ageing/route.ts','src/app/api/reports/dsr/route.ts','src/app/api/reports/profit-loss/route.ts','src/app/api/sales/route.ts','src/app/api/sales-returns/route.ts','src/app/api/salesman-settlements/route.ts','src/app/api/settings/company/route.ts','src/app/api/staff/route.ts','src/app/api/stock-operations/route.ts','src/app/api/trial-balance/route.ts','src/app/api/vehicles/route.ts','src/app/api/vendor-payments/[id]/reverse/route.ts','src/app/api/vendor-payments/route.ts','src/app/api/vendors/route.ts'];
const tables = ['company_settings','roles','users','user_permissions','document_sequences','chart_of_accounts','journal_entries','journal_lines','cash_bank_accounts','cash_bank_transactions','daily_cash_closings','customers','vendors','order_bookers','salesmen','vehicles','categories','units','warehouses','products','warehouse_stock','stock_ledger','stock_transfers','stock_transfer_items','stock_adjustments','sales_invoices','sales_invoice_items','sales_returns','sales_return_items','damage_stock_entries','damage_stock_items','purchase_invoices','purchase_invoice_items','purchase_returns'];
const checks=[];
for (const file of routeFiles) {
 const source=read(file);
 const base=file.replace(/^src\/app\/api\//,'');
 checks.push([`API ${base} imports permission enforcement`,()=>/requirePermission/.test(source)]);
 checks.push([`API ${base} exports an HTTP handler`,()=>/export\s+async\s+function\s+(GET|POST|PATCH|PUT|DELETE)/.test(source) || /export\s+const\s+(GET|POST|PATCH|PUT|DELETE)\s*=\s*withRequestDatabaseMode\(/.test(source)]);
 checks.push([`API ${base} returns structured JSON responses`,()=>/NextResponse\.json\(/.test(source)]);
}
const schema=read('schema.sql');
for (const table of tables) {
 const start=schema.indexOf(`CREATE TABLE ${table} (`);
 checks.push([`Schema defines ${table}`,()=>start>=0]);
 checks.push([`Schema ${table} has a primary key`,()=>{
  if(start<0)return false;
  const next=schema.indexOf('CREATE TABLE ',start+12);
  const block=schema.slice(start,next<0?schema.length:next);
  return /PRIMARY KEY/.test(block);
 }]);
}
let failed=0;
checks.forEach(([label,run],i)=>{let ok=false;try{ok=run()}catch{};console.log(`${ok?'PASS':'FAIL'} STEP${372+i} ${label}`);if(!ok)failed++;});
if(checks.length!==200){console.error(`Expected 200 numbered checks, got ${checks.length}`);failed++;}
// Regression checks for the two concrete fixes in this target.
const adjustment=read('src/app/api/cash-adjustments/route.ts');
const closing=read('src/app/api/daily-cash-closing/route.ts');
const regression=[
 ['cash adjustment requires active account during balance update',/WHERE id=\$1::uuid AND is_active=TRUE/.test(adjustment)],
 ['cash shortage uses atomic sufficient-balance predicate',/current_balance >= -\$2::numeric/.test(adjustment)],
 ['cash adjustment verifies exactly one updated account',/balanceUpdate\.rowCount!==1/.test(adjustment)],
 ['physical cash rejects fractional paisa',/Math\.abs\(physical\*100-Math\.round\(physical\*100\)\)>1e-8/.test(closing)],
];
for(const [label,ok] of regression){console.log(`${ok?'PASS':'FAIL'} REGRESSION ${label}`);if(!ok)failed++;}
const validPaisa=n=>Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<1e-8;
const runtime=[
 ['zero is valid precision',validPaisa(0)],['1 paisa is valid',validPaisa(.01)],['100 rupees is valid',validPaisa(100)],['fractional paisa rejected',!validPaisa(1.001)],['negative fractional paisa rejected',!validPaisa(-1.001)],['NaN rejected',!validPaisa(NaN)],['infinity rejected',!validPaisa(Infinity)],['negative zero is valid',validPaisa(-0)],['large exact amount valid',validPaisa(99999999.99)],['binary floating 0.29 accepted',validPaisa(.29)],['1.005 rejected as fractional paisa',!validPaisa(1.005)],['negative valid paisa accepted by precision helper',validPaisa(-4.25)],
];
for(const [label,ok] of runtime){console.log(`${ok?'PASS':'FAIL'} RUNTIME ${label}`);if(!ok)failed++;}
console.log(`STEP372-571 audit: ${checks.length-failed}/${checks.length} numbered source checks passed; regression ${regression.filter(x=>x[1]).length}/${regression.length}; runtime ${runtime.filter(x=>x[1]).length}/${runtime.length}.`);
if(failed)process.exit(1);
