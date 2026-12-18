'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

function analyzeLockfile(lock, cacheLines) {
  const packages = Object.entries(lock?.packages || {})
    .filter(([name, item]) => name && item && typeof item.resolved === 'string' && item.resolved.length > 0)
    .map(([name, item]) => ({ name, resolved: item.resolved }));
  const lines = Array.isArray(cacheLines) ? cacheLines : [];
  const cached = packages.filter((item) => lines.some((line) => String(line).includes(item.resolved)));
  const cachedSet = new Set(cached.map((item) => item.name));
  const missing = packages.filter((item) => !cachedSet.has(item.name));
  return {
    lockedRegistryPackages: packages.length,
    cachedPackages: cached.length,
    missingPackages: missing.length,
    missingNames: missing.map((item) => item.name),
  };
}

function main() {
  const root = process.cwd();
  const lockPath = path.join(root, 'package-lock.json');
  if (!fs.existsSync(lockPath)) {
    console.error('BLOCKED: package-lock.json not found in current project directory.');
    process.exit(2);
  }
  const lock = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
  const npm = spawnSync('npm cache ls --parseable', { shell: true, encoding: 'utf8', timeout: 15000, windowsHide: true });
  if (npm.error || npm.status !== 0) {
    console.error(`BLOCKED: unable to inspect npm cache${npm.error ? ` (${npm.error.message})` : ''}.`);
    process.exit(2);
  }
  const lines = String(npm.stdout || '').split(/\r?\n/).filter(Boolean);
  const result = analyzeLockfile(lock, lines);
  console.log(`Lockfile registry packages: ${result.lockedRegistryPackages}`);
  console.log(`Matching cached package tarballs: ${result.cachedPackages}`);
  console.log(`Missing from local npm cache: ${result.missingPackages}`);
  if (result.missingPackages) {
    console.log(`Offline npm ci is not currently possible. First missing package: ${result.missingNames[0]}`);
    console.log('Do not edit package-lock.json or substitute package versions to bypass this result.');
    process.exitCode = 1;
  } else {
    console.log('All locked registry package tarballs appear in npm cache; proceed with a controlled offline install test.');
  }
}

if (require.main === module) main();
module.exports = { analyzeLockfile };
