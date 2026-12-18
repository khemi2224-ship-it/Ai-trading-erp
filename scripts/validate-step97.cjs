const fs = require('fs');
const trial = fs.readFileSync('src/app/api/trial-balance/route.ts', 'utf8');
const sheet = fs.readFileSync('src/app/api/balance-sheet/route.ts', 'utf8');
const checks = [
  ['Trial Balance retains inactive accounts with posted history', /a\.is_active OR EXISTS/.test(trial) && /historical_jl\.gl_account_id=a\.id/.test(trial)],
  ['Trial Balance historical account inclusion respects selected as-of date', /historical_je\.entry_date <= \$1::date/.test(trial)],
  ['Trial Balance only counts posted historical journals', /historical_je\.status='POSTED'/.test(trial)],
  ['Trial Balance still includes active accounts with zero activity', /WHERE \(a\.is_active OR EXISTS/.test(trial)],
  ['Balance Sheet retains inactive balance-sheet accounts with posted history', /a\.is_active OR EXISTS/.test(sheet) && /historical_jl\.gl_account_id=a\.id/.test(sheet)],
  ['Balance Sheet historical inclusion respects selected as-of date', /historical_je\.entry_date <= \$1::date/.test(sheet)],
  ['Balance Sheet only counts posted historical journals', /historical_je\.status='POSTED'/.test(sheet)],
  ['Balance Sheet still restricts displayed accounts to balance-sheet types', /a\.account_type IN \('ASSET','LIABILITY','EQUITY'\)/.test(sheet)],
  ['Both reports preserve existing date-scoped posted-journal aggregation', /je\.status='POSTED' AND je\.entry_date <= \$1::date/.test(trial) && /je\.status='POSTED' AND je\.entry_date <= \$1::date/.test(sheet)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP97 inactive-account historical balance visibility: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
