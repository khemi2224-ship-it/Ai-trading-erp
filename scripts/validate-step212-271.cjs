const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const report = fs.readFileSync(path.join(root, 'STEP212-271-ERP-CONTROL-AUDIT.md'), 'utf8');
const checks = [
  ['target test command registered', pkg.scripts['test:erp-control:step212-271'] === 'node scripts/test-erp-control-step212-271.cjs'],
  ['target validator registered', pkg.scripts['validate:step212-271'] === 'node scripts/validate-step212-271.cjs && npm run test:erp-control:step212-271'],
  ['consolidated validation includes this target', pkg.scripts['validate:consolidated'].includes('npm run validate:step212-271')],
  ['60 numbered steps documented', (report.match(/STEP\d{3} —/g) || []).length === 60],
  ['60 source contract checks defined', (fs.readFileSync(path.join(root, 'scripts/test-erp-control-step212-271.cjs'), 'utf8').match(/\['STEP\d{3} /g) || []).length === 60],
  ['salesman settlement money precision fix present', /every\(validMoney\)/.test(fs.readFileSync(path.join(root, 'src/app/api/salesman-settlements/route.ts'), 'utf8'))],
  ['salesman settlement date ordering fix present', /dispatchDate > body\.settlementDate/.test(fs.readFileSync(path.join(root, 'src/app/api/salesman-settlements/route.ts'), 'utf8'))],
  ['salesman settlement line cap present', /lines\.length > 500/.test(fs.readFileSync(path.join(root, 'src/app/api/salesman-settlements/route.ts'), 'utf8'))],
  ['live database limitation explicitly documented', /No live PostgreSQL/.test(report)],
  ['production readiness is not claimed', /Production readiness is not claimed/.test(report)],
  ['validation output file exists', fs.existsSync(path.join(root, 'STEP212-271-VALIDATION-OUTPUT.log'))],
  ['source package lock retained', fs.existsSync(path.join(root, 'package-lock.json'))],
];
let fail = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; }
console.log(`STEP212-271 validator: ${checks.length - fail}/${checks.length} passed`);
if (fail) process.exit(1);
