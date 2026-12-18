const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const required = [
  'src/lib/csv.ts',
  'src/app/api/activity-history/route.ts',
  'src/components/ChequesManager.tsx',
  'src/components/ReconciliationAuditDashboard.tsx',
  'scripts/test-erp-quality-step572-971.cjs',
  'STEP572-971-SECURITY-AND-DATA-QUALITY-AUDIT.md',
  'STEP572-971-VALIDATION-OUTPUT.log',
];
let failed = 0;
for (const file of required) {
  const ok = fs.existsSync(path.join(root, file));
  console.log(`${ok ? 'PASS' : 'FAIL'} required artifact ${file}`);
  if (!ok) failed++;
}
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const checks = [
  ['target test script registered', pkg.scripts['test:erp-quality:step572-971'] === 'node scripts/test-erp-quality-step572-971.cjs'],
  ['target validator registered', pkg.scripts['validate:step572-971'] === 'node scripts/validate-step572-971.cjs && npm run test:erp-quality:step572-971'],
  ['consolidated validation includes target', pkg.scripts['validate:consolidated'].includes('npm run validate:step572-971')],
];
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
if (failed) process.exit(1);
console.log('STEP572-971 package validation: 10/10 passed.');
