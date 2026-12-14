const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const router = read('src/app/(erp)/[module]/page.tsx');
const report = read('STEP84-INTEGRATION-GAP-AUDIT.md');
const sourceFiles = fs.readdirSync(path.join(root, 'src'), { recursive: true });
const sourceText = sourceFiles.filter(x => typeof x === 'string').filter(x => /\.(ts|tsx|js|jsx)$/.test(x)).map(x => read(path.join('src', x))).join('\n');
const checks = [
  ['ERP module router exists', router.includes('export default async function ModulePage')],
  ['Dedicated module fallback prevents incomplete transaction posting', router.includes('Module implementation pending') && router.includes('No transaction entry or accounting posting is enabled')],
  ['STEP84 audit records live QR as unimplemented', report.includes('Dynamic merchant QR payments are not implemented')],
  ['STEP84 audit records production build blocker', report.includes('Production build remains unverified')],
  ['STEP84 audit records PostgreSQL verification gap', report.includes('Database-backed verification remains outstanding')],
  ['No false-positive QR provider implementation', !/easypaisa|jazzcash|raast|merchant.?qr|payment.?qr/i.test(sourceText)],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`STEP84 audit integrity: ${checks.length - failed}/${checks.length} checks passed`);
process.exitCode = failed ? 1 : 0;
