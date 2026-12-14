const fs = require('node:fs');
const path = require('node:path');
const pkg = require('../package.json');
const checks = [
  ['package manifest exists', fs.existsSync(path.join(__dirname, '..', 'package.json'))],
  ['lockfile exists', fs.existsSync(path.join(__dirname, '..', 'package-lock.json'))],
  ['strict TypeScript enabled', require('../tsconfig.json').compilerOptions.strict === true],
  ['noEmit TypeScript enabled', require('../tsconfig.json').compilerOptions.noEmit === true],
  ['build check command registered', pkg.scripts['check:build'] === 'node scripts/check-build-step80.cjs'],
  ['build runner exists', fs.existsSync(path.join(__dirname, 'check-build-step80.cjs'))],
];
let failed = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failed++; }
console.log(`${checks.length - failed}/${checks.length} static checks passed`);
process.exit(failed ? 1 : 0);
