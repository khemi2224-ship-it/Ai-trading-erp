'use strict';
const fs = require('node:fs');
const cp = require('node:child_process');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const checks = [
  ['production setup script exists', fs.existsSync(path.join(__dirname, 'setup-production.cjs'))],
  ['setup:production npm script wired', pkg.scripts?.['setup:production'] === 'node scripts/setup-production.cjs'],
  ['check:production-setup npm script wired', pkg.scripts?.['check:production-setup'] === 'node scripts/setup-production.cjs --check-only'],
  ['npm ci lockfile exists', fs.existsSync(path.join(root, 'package-lock.json'))],
];
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'}: ${label}`);
const run = cp.spawnSync(process.execPath, [path.join(__dirname, 'setup-production.cjs'), '--check-only'], { cwd: root, encoding: 'utf8' });
if (run.stdout) process.stdout.write(run.stdout);
if (run.stderr) process.stderr.write(run.stderr);
checks.push(['setup preflight executes successfully', run.status === 0]);
const failed = checks.filter(([, ok]) => !ok);
console.log(`STEP78: ${checks.length - failed.length}/${checks.length} checks passed.`);
process.exit(failed.length ? 1 : 0);
