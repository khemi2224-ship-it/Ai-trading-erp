const fs = require('fs');
const expense = fs.readFileSync('src/app/api/expenses/route.ts', 'utf8');
const cash = fs.readFileSync('src/app/api/cash-adjustments/route.ts', 'utf8');
const checks = [
  ['Expense amount must be positive', /!Number\.isFinite\(amount\) \|\| amount <= 0/.test(expense)],
  ['Expense amount rejects more than two decimal places', /Math\.abs\(amount \* 100 - Math\.round\(amount \* 100\)\) > 1e-8/.test(expense)],
  ['Expense validation occurs before transaction begins', expense.indexOf('Expense amount must be greater than zero and have at most two decimal places') < expense.indexOf("await client.query('BEGIN')")],
  ['Expense still locks selected cash/bank account', /FOR UPDATE/.test(expense)],
  ['Cash adjustment request validates source cash difference precision', /Cash difference must have at most two decimal places/.test(cash)],
  ['Cash adjustment approval revalidates positive amount precision', /Invalid adjustment amount\. It must be positive and have at most two decimal places/.test(cash)],
  ['Cash adjustment approval locks request, closing and account', /FOR UPDATE OF r,d,a/.test(cash)],
  ['Cash adjustment posting remains in transaction', cash.lastIndexOf("await client.query('BEGIN')") < cash.indexOf('const journalId=await postJournalEntry') && cash.indexOf('const journalId=await postJournalEntry') < cash.lastIndexOf("await client.query('COMMIT')")],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP95: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
