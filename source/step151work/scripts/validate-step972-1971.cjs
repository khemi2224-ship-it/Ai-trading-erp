const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const required = [
  'src/lib/csv.ts',
  'scripts/test-erp-quality-step972-1971.cjs',
  'scripts/validate-step972-1971.cjs',
  'STEP972-1971-1000-POINT-ERP-AUDIT.md',
  'STEP972-1971-VALIDATION-OUTPUT.log',
  'STEP572-971-VALIDATION-OUTPUT.log',
];
let failed = 0;
for (const file of required) {
  const ok = fs.existsSync(path.join(root, file)) && fs.statSync(path.join(root, file)).size > 0;
  console.log(`${ok ? 'PASS' : 'FAIL'} required artifact ${file}`);
  if (!ok) failed++;
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const checks = [
  ['target test script registered', pkg.scripts['test:erp-quality:step972-1971'] === 'node scripts/test-erp-quality-step972-1971.cjs'],
  ['target validator registered', pkg.scripts['validate:step972-1971'] === 'node scripts/validate-step972-1971.cjs && npm run test:erp-quality:step972-1971'],
  ['consolidated validation includes latest target', pkg.scripts['validate:consolidated'].includes('npm run validate:step972-1971') && pkg.scripts['validate:consolidated'].includes('npm run validate:step4023-4032') && pkg.scripts['validate:consolidated'].endsWith('npm run validate:step4023-4032')],
  ['CSV helper guards Unicode whitespace and BOM', /\[\^?\\s\\uFEFF\]/.test(fs.readFileSync(path.join(root, 'src/lib/csv.ts'), 'utf8')) || /\\s\\uFEFF/.test(fs.readFileSync(path.join(root, 'src/lib/csv.ts'), 'utf8'))],
];
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
if (failed) process.exit(1);
console.log('STEP972-1971 package validation: 10/10 passed.');
