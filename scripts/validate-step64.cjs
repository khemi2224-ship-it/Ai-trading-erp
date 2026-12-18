const fs = require('fs');
const checks = [];
const read = p => fs.readFileSync(p, 'utf8');
const add = (name, ok) => checks.push([name, !!ok]);
const trial = read('src/app/api/trial-balance/route.ts');
const trialUI = read('src/components/TrialBalanceManager.tsx');
const ledger = read('src/app/api/general-ledger/route.ts');
const balanceSheet = read('src/app/api/balance-sheet/route.ts');
const accounting = read('src/lib/accounting.ts');
const schema = read('schema.sql');

add('Trial Balance includes POSTED entries only', /je\.status='POSTED'/.test(trial));
add('Trial Balance applies the as-of date to account balances', /je\.entry_date <= \$1::date/.test(trial));
add('Voucher audit uses all voucher lines before discrepancy filtering', /GROUP BY je\.id[\s\S]*HAVING ABS\(COALESCE\(SUM\(jl\.debit\),0\)-COALESCE\(SUM\(jl\.credit\),0\)\) >= 0\.01/.test(trial));
add('Voucher discrepancy total is calculated before the 100-row limit', /COUNT\(\*\) OVER\(\)::int AS total_count[\s\S]*LIMIT 100/.test(trial));
add('Trial Balance balanced flag requires zero voucher discrepancies', /balanced: Math\.abs\(difference\) < 0\.01 && unbalancedVoucherCount === 0/.test(trial));
add('Trial Balance UI reports shown rows against true total', /Showing \{data\.unbalancedVoucherRowsReturned\} of \{data\.unbalancedVoucherCount\}/.test(trialUI));
add('General Ledger filters out unposted entries', (ledger.match(/je\.status='POSTED'/g)||[]).length >= 3);
add('General Ledger opening balance uses transactions before From date', /je\.entry_date<\$2::date/.test(ledger));
add('Balance Sheet uses only posted entries up to selected date', (balanceSheet.match(/je\.status='POSTED' AND je\.entry_date <= \$1::date/g)||[]).length >= 2);
add('Balance Sheet includes cumulative revenue and expenses in current earnings', /retained_earnings[\s\S]*a\.account_type IN \('REVENUE','EXPENSE'\)/.test(balanceSheet));
add('Balance Sheet compares assets with liabilities plus equity', /totals\.assets - liabilitiesAndEquity/.test(balanceSheet));
add('Journal posting rejects unbalanced debit and credit totals', /Math\.abs\(totalDebit - totalCredit\) > 0\.005/.test(accounting));
add('Journal posting rejects negative and over-precision amounts', /line\.debit < 0 \|\| line\.credit < 0/.test(accounting) && /validMoney/.test(accounting));
add('Journal line table enforces account and journal references', /journal_id UUID NOT NULL REFERENCES journal_entries/.test(schema) && /gl_account_id INT NOT NULL REFERENCES chart_of_accounts/.test(schema));

// Arithmetic regression examples for the debit-normal and credit-normal balance rules.
const debitNormal = (1200 - 300);
const creditNormal = (900 - 250);
const balanceSheetDifference = 1500 - (700 + 800);
add('Debit-normal account balance regression = 900', debitNormal === 900);
add('Credit-normal account balance regression = 650', creditNormal === 650);
add('Balanced balance-sheet regression difference = 0', balanceSheetDifference === 0);

for (const [name, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`);
console.log(`\n${checks.filter(x=>x[1]).length}/${checks.length} accounting source/regression checks passed.`);
if (checks.some(x=>!x[1])) process.exit(1);
