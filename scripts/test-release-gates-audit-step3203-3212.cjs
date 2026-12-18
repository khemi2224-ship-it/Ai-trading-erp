'use strict';
const { spawnSync } = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const run = spawnSync(process.execPath, [path.join(root, 'scripts/audit-release-gates-step3033-3042.cjs')], { cwd: root, encoding: 'utf8' });
const output = `${run.stdout || ''}${run.stderr || ''}`;
const checks = [
  ['release-gate audit recognizes implemented signed Test Mode', /PASS Owner Preview\/Test Mode is implemented in runtime source/.test(output)],
  ['release-gate audit verifies isolated database and wrapped business routes', /PASS Test Mode has isolated database boundary and protected selection/.test(output)],
  ['release-gate audit retains missing build dependencies as a blocker', /BLOCKER Build dependencies are installed locally/.test(output)],
  ['audit does not falsely fail the implemented Test Mode checks', !/BLOCKER Owner Preview\/Test Mode is implemented in runtime source|BLOCKER Test Mode has isolated database boundary/.test(output)],
  ['audit output explicitly reports a build blocker and exits non-zero', run.status === 1 && /blockers/.test(output)],
];
let failures = 0;
for (const [label, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`); if (!ok) failures++; }
console.log(`STEP3203-3212 release-gate audit regression: ${checks.length - failures}/${checks.length} PASS`);
if (failures) process.exit(1);
