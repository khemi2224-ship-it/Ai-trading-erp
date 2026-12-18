#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const launcher = fs.readFileSync(path.join(root, 'owner-preview-tools', 'RUN-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const bootstrap = fs.readFileSync(path.join(root, 'owner-preview-tools', 'START-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'owner-preview-tools', 'README-OWNER-PREVIEW-WINDOWS.txt'), 'utf8');
let passed = 0;
function check(name, fn) { fn(); passed += 1; console.log(`PASS ${name}`); }
check('production launcher refuses to run without project .env', () => assert.match(launcher, /if \(-not \(Test-Path '\.env'\)\)/));
check('production launcher loads all required credentials from project .env', () => {
  for (const key of ['DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME']) assert.ok(launcher.includes(key));
});
check('production launcher enforces minimum secret and admin password lengths', () => {
  assert.match(launcher, /AUTH_SECRET.*Length -lt 32/);
  assert.match(launcher, /ADMIN_PASSWORD.*Length -lt 12/);
});
check('production launcher rechecks both PostgreSQL targets before serving', () => {
  assert.match(launcher, /npm run check:owner-preview-db/);
  assert.ok(launcher.indexOf('npm run check:owner-preview-db') < launcher.indexOf('npm run start'));
});
check('production launcher requires a completed Next.js production build', () => assert.match(launcher, /Test-Path '\.next\/BUILD_ID'/));
check('production launcher starts Next.js production server and never dev server', () => {
  assert.match(launcher, /npm run start/);
  assert.doesNotMatch(launcher, /npm run dev/);
});
check('launcher restores inherited process environment after server exits', () => {
  assert.match(launcher, /finally\s*\{/);
  assert.match(launcher, /SetEnvironmentVariable\(\$Name, \$Original\[\$Name\], 'Process'\)/);
});
check('bootstrap creates production build before migration and documents TEST-only review', () => {
  assert.ok(bootstrap.indexOf('npm run build') < bootstrap.indexOf('npm run init:owner-preview-db'));
  assert.match(readme, /production server/i);
  assert.match(readme, /persistent TEST label/i);
});
console.log(`STEP3233-3242 production launcher contract tests: ${passed}/8 PASS`);
