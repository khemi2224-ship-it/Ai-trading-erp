const fs = require('fs');
const route = fs.readFileSync('src/app/api/bank-reconciliation/route.ts','utf8');
const ui = fs.readFileSync('src/components/BankReconciliationManager.tsx','utf8');
const reopen = fs.readFileSync('src/app/api/bank-reconciliation/[id]/reopen/route.ts','utf8');
const checks = [
  ['correction event history is queried from the dedicated immutable event table', /FROM bank_reconciliation_correction_events e/.test(route)],
  ['event history is scoped to selected bank account and overlapping statement period', /s\.cash_bank_account_id=\$1::uuid AND s\.period_to >= \$2::date AND s\.period_from <= \$3::date/.test(route)],
  ['event history includes operator identity', /u\.full_name AS performed_by_name/.test(route)],
  ['event history includes reason and affected transaction count', /e\.reason,e\.affected_transaction_count/.test(route)],
  ['event history endpoint remains protected by view permission', /requirePermission\('bank-reconciliation', 'view'\)/.test(route)],
  ['reopening remains protected by edit permission', /requirePermission\('bank-reconciliation', 'edit'\)/.test(reopen)],
  ['UI renders a dedicated correction audit table', /Bank Reconciliation Correction Audit History/.test(ui) && /data\.correctionEvents\.map/.test(ui)],
  ['UI shows timestamp, operator, affected count and reason', /performed_by_name/.test(ui) && /affected_transaction_count/.test(ui) && /e\.reason/.test(ui)],
  ['empty audit history is clearly represented', /No correction\/reopening events found/.test(ui)],
  ['event history is returned with the reconciliation payload', /correctionEvents: correctionEvents\.rows/.test(route)],
];
let failed=0;
for (const [name,ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if(!ok) failed++; }
console.log(`STEP148: ${checks.length-failed}/${checks.length} checks passed`);
if(failed) process.exit(1);
