#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const pkgPath = path.join(root, 'package.json');
const lockPath = path.join(root, 'package-lock.json');
const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
const major = Number(process.versions.node.split('.')[0]);
function fail(message) { console.error(`ERROR: ${message}`); process.exit(1); }
if (major < 20) fail(`Node.js 20 or newer is required. Current: ${process.version}`);
if (!pkg.scripts?.build) fail('package.json is missing the build script.');
if (!pkg.dependencies?.next || !pkg.devDependencies?.typescript) fail('Next.js or TypeScript dependency is missing.');
if (lock.name !== pkg.name || lock.version !== pkg.version) fail('package-lock.json does not match package.json name/version.');
if (lock.lockfileVersion !== 3) fail(`Expected lockfileVersion 3; found ${lock.lockfileVersion}.`);
console.log(`Environment OK: Node ${process.version}; npm ${process.env.npm_config_user_agent || 'available through npm'}`);
console.log('Lockfile and required build dependencies declarations verified.');
if (process.argv.includes('--check-only')) {
  console.log('CHECK ONLY: no packages installed and no build attempted.');
  process.exit(0);
}
const isWin = process.platform === 'win32';
const npm = isWin ? 'npm.cmd' : 'npm';
function run(args, label) {
  console.log(`\n> ${npm} ${args.join(' ')}`);
  const result = spawnSync(npm, args, { cwd: root, stdio: 'inherit', shell: isWin, env: process.env, timeout: 15 * 60 * 1000 });
  if (result.error) fail(`${label} could not complete: ${result.error.message}`);
  if (result.signal) fail(`${label} was interrupted (${result.signal}).`);
  if (result.status !== 0) fail(`${label} failed with exit code ${result.status}. Check internet access and npm registry access, then rerun.`);
}
run(['ci', '--no-audit', '--no-fund'], 'Dependency installation (npm ci)');
run(['run', 'build'], 'Next.js production build');
console.log('\nSUCCESS: dependencies installed and production build completed.');
