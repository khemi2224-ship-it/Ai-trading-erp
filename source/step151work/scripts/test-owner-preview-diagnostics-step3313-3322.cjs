#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const script = fs.readFileSync(path.join(root, 'owner-preview-tools/DIAGNOSE-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
const checks = [
  ['diagnostic explicitly read-only', () => assert.match(script, /does not install packages, edit \.env, create databases, or run migrations/)],
  ['Node.js minimum checked', () => assert.match(script, /20\.9\.0/)],
  ['npm minimum checked', () => assert.match(script, /10\.9\.0/)],
  ['all required env keys checked', () => { for (const k of ['DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME']) assert.ok(script.includes(k)); }],
  ['credential values never printed', () => assert.match(script, /value hidden/)],
  ['PostgreSQL scheme validated', () => assert.match(script, /postgresql/)],
  ['DNS resolution checked', () => assert.match(script, /GetHostAddresses/)],
  ['TCP endpoint checked', () => assert.match(script, /Test-NetConnection/)],
  ['npm registry check is bounded', () => assert.match(script, /npm ping --fetch-timeout=10000 --fetch-retries=0/)],
  ['offline cache warning included', () => assert.match(script, /offline npm ci is not expected to work/)],
  ['missing build marker warned', () => assert.match(script, /Production build marker missing/)],
  ['diagnostic does not run migrations', () => assert.doesNotMatch(script, /npm run (?:db:migrate|init:owner-preview-db|seed:admin)/)],
];
let passed = 0;
for (const [name, fn] of checks) { try { fn(); passed++; console.log(`PASS ${name}`); } catch (e) { console.error(`FAIL ${name}: ${e.message}`); } }
console.log(`STEP3313-3322 Owner Preview diagnostics checks: ${passed}/${checks.length} PASS`);
if (passed !== checks.length) process.exit(1);
