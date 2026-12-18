const fs = require('fs');
const api = fs.readFileSync('src/app/api/salesman-settlements/route.ts', 'utf8');
const ui = fs.readFileSync('src/components/SalesmanSettlementManager.tsx', 'utf8');
const postGuard = api.indexOf("ss.status <> 'REJECTED'");
const getStart = api.indexOf('const [staff, accounts, invoices, settlements]');
const invoiceQuery = api.slice(getStart, api.indexOf('pool.query(`SELECT ss.*', getStart));
const checks = [
  ['Settlement invoice picker query excludes invoices already in non-rejected settlements', /NOT EXISTS\s*\(SELECT 1 FROM salesman_settlement_lines ssl JOIN salesman_settlements ss ON ss\.id=ssl\.settlement_id WHERE ssl\.sales_invoice_id=si\.id AND ss\.status <> 'REJECTED'\)/.test(invoiceQuery)],
  ['Rejected settlements do not permanently hide invoices from the picker', /ss\.status <> 'REJECTED'/.test(invoiceQuery)],
  ['Invoice picker still restricts to posted invoices', /si\.status='POSTED'/.test(invoiceQuery)],
  ['Invoice picker still requires an assigned salesman', /si\.salesman_id IS NOT NULL/.test(invoiceQuery)],
  ['POST endpoint retains duplicate settlement protection', /alreadySettled/.test(api) && postGuard >= 0],
  ['POST endpoint still checks formal returns before allowing value-only return entry', /formalReturns/.test(api) && /returnInvoiceIds/.test(api)],
  ['UI builds selectable invoices from API-provided invoice list', /data\.invoices\.filter\(i=>i\.salesman_id===salesmanId&&i\.vehicle_id===vehicleId\)/.test(ui)],
  ['UI refreshes invoice list after settlement save', /setLines\(\[\]\);setRemarks\(''\);await load\(\)/.test(ui)],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`STEP89 settlement picker eligibility: ${checks.length-failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
