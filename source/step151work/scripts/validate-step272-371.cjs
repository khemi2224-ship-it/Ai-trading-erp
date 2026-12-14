const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root,p),'utf8');
const pkg = JSON.parse(read('package.json'));
const report = read('STEP272-371-FINANCIAL-GUARD-AUDIT.md');
const tests = read('scripts/test-erp-financial-guards-step272-371.cjs');
const purchases = read('src/app/api/purchases/route.ts');
const expenses = read('src/app/api/expenses/route.ts');
const cheques = read('src/app/api/cheques/route.ts');
const reversal = read('src/services/paymentReversal.service.ts');
const checks = [
  ['target test command registered',pkg.scripts['test:financial-guards:step272-371']==='node scripts/test-erp-financial-guards-step272-371.cjs'],
  ['target validator command registered',pkg.scripts['validate:step272-371']==='node scripts/validate-step272-371.cjs && npm run test:financial-guards:step272-371'],
  ['consolidated validation includes target',pkg.scripts['validate:consolidated'].includes('npm run validate:step272-371')],
  ['100 numbered steps documented',(report.match(/STEP\d{3} —/g)||[]).length===100],
  ['100 source assertions defined',(tests.match(/^add\(\d{3},/gm)||[]).length===100],
  ['purchase balance is locked',/current_balance FROM cash_bank_accounts WHERE id=\$1 AND is_active FOR UPDATE/.test(purchases)],
  ['purchase debit is atomic',/current_balance >= \$2 RETURNING id/.test(purchases)],
  ['purchase debit verifies row count',/balanceUpdate\.rowCount !== 1/.test(purchases)],
  ['expense debit is atomic',/current_balance >= \$2 RETURNING id/.test(expenses)],
  ['expense debit verifies row count',/balanceUpdate\.rowCount !== 1/.test(expenses)],
  ['outward cheque overdraft guard exists',/current_balance >= \$4/.test(cheques)],
  ['cheque paisa precision guard exists',/Math\.abs\(amount\*100-Math\.round\(amount\*100\)\)>1e-8/.test(cheques)],
  ['receipt reversal cash debit is atomic',/current_balance >= \$1 RETURNING id/.test(reversal)],
  ['receipt reversal verifies row count',/cashUpdate\.rowCount !== 1/.test(reversal)],
  ['live database limitation documented',/No live PostgreSQL credentials/.test(report)],
  ['production readiness not claimed',/Production readiness is not claimed/.test(report)],
  ['prior package lock retained',fs.existsSync(path.join(root,'package-lock.json'))],
];
let failed=0;
for(const [label,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${label}`);if(!ok)failed++;}
console.log(`STEP272-371 package validator: ${checks.length-failed}/${checks.length} passed`);
if(failed)process.exit(1);
