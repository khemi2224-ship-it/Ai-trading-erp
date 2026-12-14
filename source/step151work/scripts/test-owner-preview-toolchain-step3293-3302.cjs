#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const launcher = fs.readFileSync(path.join(root, 'owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const readme = fs.readFileSync(path.join(root, 'owner-preview-tools/README-OWNER-PREVIEW-WINDOWS.txt'), 'utf8');
const run = fs.readFileSync(path.join(root, 'owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const checks = [
  ['package engine requires Node 20.9.0+', () => assert.equal(pkg.engines.node, '>=20.9.0')],
  ['package engine requires npm 10.9.0+', () => assert.equal(pkg.engines.npm, '>=10.9.0')],
  ['Windows bootstrap enforces Node 20.9.0+', () => assert.match(launcher, /nodeVersion\s*-lt\s*\[version\]'20\.9\.0'/)],
  ['Windows bootstrap enforces npm 10.9.0+', () => assert.match(launcher, /npmVersion\s*-lt\s*\[version\]'10\.9\.0'/)],
  ['bootstrap fails before install when Node is too old', () => assert.ok(launcher.indexOf('Node.js 20.9.0+') < launcher.indexOf('npm ci'))],
  ['bootstrap fails before install when npm is too old', () => assert.ok(launcher.indexOf('npm 10.9.0+') < launcher.indexOf('npm ci'))],
  ['Windows manual states exact Node minimum', () => assert.match(readme, /Node\.js 20\.9\.0 or newer/)],
  ['Windows manual states exact npm minimum', () => assert.match(readme, /npm 10\.9\.0 or newer/)],
  ['runtime launcher rechecks database preflight before start', () => assert.ok(run.indexOf('npm run check:owner-preview-db') < run.indexOf('npm run start'))],
  ['runtime launcher restores preview environment after exit', () => assert.match(run, /finally\s*\{[\s\S]*OWNER_PREVIEW_MODE[\s\S]*\}/)],
];
let passed = 0;
for (const [name, fn] of checks) { try { fn(); passed++; console.log(`PASS ${name}`); } catch (e) { console.error(`FAIL ${name}: ${e.message}`); } }
console.log(`STEP3293-3302 Owner Preview toolchain checks: ${passed}/${checks.length} PASS`);
if (passed !== checks.length) process.exit(1);
