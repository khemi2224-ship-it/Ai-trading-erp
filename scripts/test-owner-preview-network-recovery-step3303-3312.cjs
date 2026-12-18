#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const launcher = fs.readFileSync(path.join(root, 'owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'owner-preview-tools/README-OWNER-PREVIEW-WINDOWS.txt'), 'utf8');
const checks = [
  ['registry ping has a 20-second timeout', () => assert.match(launcher, /npm ping --fetch-timeout=20000 --fetch-retries=0/)],
  ['registry ping has no automatic retry loop', () => assert.match(launcher, /npm ping --fetch-timeout=20000 --fetch-retries=0[\s\S]*?if \(\$LASTEXITCODE -ne 0\)/)],
  ['registry failure stops before dependency install', () => assert.ok(launcher.indexOf('Cannot reach https://registry.npmjs.org') < launcher.indexOf('npm ci'))],
  ['registry failure explains DNS and proxy checks', () => assert.match(launcher, /DNS, proxy\/firewall/)],
  ['npm ci has a 60-second request timeout', () => assert.match(launcher, /npm ci --no-audit --no-fund --fetch-timeout=60000/)],
  ['npm ci uses bounded retries', () => assert.match(launcher, /--fetch-retries=2/)],
  ['npm ci failure stops before build', () => assert.ok(launcher.indexOf('npm ci failed') < launcher.indexOf('npm run build'))],
  ['manual documents offline cache limitation', () => assert.match(readme, /cannot be installed\noffline unless all exact locked package tarballs are already present/)],
  ['manual prohibits lockfile workaround', () => assert.match(readme, /Do not replace the lockfile or use unpinned packages/)],
  ['database migration remains after successful build', () => assert.ok(launcher.indexOf('npm run build') < launcher.indexOf('npm run db:migrate'))],
];
let passed = 0;
for (const [name, fn] of checks) { try { fn(); passed++; console.log(`PASS ${name}`); } catch (e) { console.error(`FAIL ${name}: ${e.message}`); } }
console.log(`STEP3303-3312 network recovery checks: ${passed}/${checks.length} PASS`);
if (passed !== checks.length) process.exit(1);
