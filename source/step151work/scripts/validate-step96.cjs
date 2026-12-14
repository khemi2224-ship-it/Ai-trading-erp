const fs = require('fs');
const route = fs.readFileSync('src/app/api/bank-reconciliation/route.ts', 'utf8');
const checks = [
  ['Statement opening and closing balances use shared two-decimal validation', /moneyValue\(body\.statementOpening, 'Statement opening balance'\)/.test(route) && /moneyValue\(body\.statementClosing, 'Statement closing balance'\)/.test(route)],
  ['Money validator rejects missing, non-finite and over-precision values', /value === null \|\| value === undefined \|\| value === ''/.test(route) && /Number\.isFinite\(amount\)/.test(route) && /Math\.abs\(amount \* 100 - Math\.round\(amount \* 100\)\) > 1e-8/.test(route)],
  ['Reconciliation accepts at most 500 UUID transaction IDs', /ids\.length > 500/.test(route) && /\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}/i.test(route)],
  ['Duplicate transaction IDs remain blocked', /new Set\(ids\)\.size !== ids\.length/.test(route)],
  ['Only valid bank movement types can be reconciled', /BANK_RECEIPT', 'BANK_TRANSFER_IN', 'BANK_PAYMENT', 'BANK_TRANSFER_OUT/.test(route) && /valid bank movement/.test(route)],
  ['Selected database transaction amounts are revalidated', /selected\.rows\.some\(\(row: any\) => \{ const amount = Number\(row\.amount\)/.test(route)],
  ['Bank account and selected transactions remain row-locked', /FOR UPDATE`/.test(route) && /FOR UPDATE`,\s*\[accountId, ids, from, to\]/.test(route)],
  ['Reconciliation updates and commit remain in one transaction', route.indexOf("await client.query('BEGIN')") < route.indexOf('UPDATE cash_bank_transactions SET is_reconciled=TRUE') && route.indexOf('UPDATE cash_bank_transactions SET is_reconciled=TRUE') < route.indexOf("await client.query('COMMIT')")],
  ['Failure path rolls back and always releases client', /ROLLBACK/.test(route) && /finally \{ client\.release\(\); \}/.test(route)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP96 bank reconciliation safeguards: ${checks.length - failed}/${checks.length} checks passed`);
if (failed) process.exit(1);
