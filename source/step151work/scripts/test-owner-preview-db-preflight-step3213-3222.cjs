#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseDatabaseIdentity, validateOwnerPreviewDatabaseNames } = require('./owner-preview-db-preflight.cjs');
const root = path.resolve(__dirname, '..');
let passed = 0;
function check(name, fn) { fn(); passed += 1; console.log(`PASS ${name}`); }
check('parses PostgreSQL URL and default port', () => {
  const value = parseDatabaseIdentity('postgresql://user:secret@db.example/erp_dev', 'DATABASE_URL');
  assert.equal(value.key, 'db.example:5432/erp_dev');
});
check('normalizes host case and explicit default port', () => {
  const a = parseDatabaseIdentity('postgres://u:p@DB.EXAMPLE/erp_dev', 'A');
  const b = parseDatabaseIdentity('postgres://u:p@db.example:5432/erp_dev', 'B');
  assert.equal(a.key, b.key);
});
check('rejects missing and malformed URLs', () => {
  assert.throws(() => parseDatabaseIdentity('', 'DATABASE_URL'), /missing/);
  assert.throws(() => parseDatabaseIdentity('not-a-url', 'DATABASE_URL'), /valid PostgreSQL URL/);
});
check('rejects non-PostgreSQL protocols and missing database names', () => {
  assert.throws(() => parseDatabaseIdentity('https://db.example/erp_dev', 'DATABASE_URL'), /must use/);
  assert.throws(() => parseDatabaseIdentity('postgres://db.example', 'DATABASE_URL'), /hostname and database name/);
});
check('requires clearly named disposable development and TEST databases', () => {
  const live = parseDatabaseIdentity('postgres://u:p@db.example/ai_trading_erp_dev', 'DATABASE_URL');
  const test = parseDatabaseIdentity('postgres://u:p@db.example/ai_trading_erp_test', 'TEST_DATABASE_URL');
  assert.equal(validateOwnerPreviewDatabaseNames(live, test), true);
  assert.throws(() => validateOwnerPreviewDatabaseNames(parseDatabaseIdentity('postgres://u:p@db.example/erp_main', 'DATABASE_URL'), test), /must clearly identify a disposable/);
  assert.throws(() => validateOwnerPreviewDatabaseNames(live, parseDatabaseIdentity('postgres://u:p@db.example/erp_backup', 'TEST_DATABASE_URL')), /must clearly identify a disposable TEST/);
});
check('rejects production/live database names', () => {
  for (const name of ['erp_prod', 'production', 'erp-live', 'my_production_db']) {
    assert.throws(() => parseDatabaseIdentity(`postgres://u:p@db.example/${name}`, 'TEST_DATABASE_URL'), /looks like production\/live/);
  }
});
check('preflight performs read-only SELECT and does not run migrations', () => {
  const source = fs.readFileSync(path.join(__dirname, 'owner-preview-db-preflight.cjs'), 'utf8');
  assert.match(source, /SELECT current_database\(\)/);
  assert.match(source, /BEGIN READ ONLY/);
  assert.match(source, /DATABASE_URL database name must clearly identify a disposable/);
  assert.match(source, /TEST_DATABASE_URL database name must clearly identify a disposable TEST/);
  assert.match(source, /inet_server_addr\(\)/);
  assert.match(source, /inet_server_port\(\)/);
  assert.match(source, /serverIdentities\[0\] === serverIdentities\[1\]/);
  assert.doesNotMatch(source, /\b(?:INSERT|UPDATE|DELETE|CREATE|ALTER|DROP)\s+/i);
  assert.match(source, /connectionTimeoutMillis/);
});
check('base schema initializer is non-destructive and transactional for empty databases', () => {
  const source = fs.readFileSync(path.join(__dirname, 'owner-preview-initialize-db.cjs'), 'utf8');
  assert.match(source, /table_type = 'BASE TABLE'/);
  assert.match(source, /existing.size === 0/);
  assert.match(source, /CORE_TABLES/);
  assert.match(source, /await target.client.query\('BEGIN'\)/);
  assert.match(source, /await target.client.query\('ROLLBACK'\)/);
  assert.doesNotMatch(source, /\b(?:DROP TABLE|TRUNCATE TABLE)\b/i);
});
check('package scripts expose preflight and test commands', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.scripts['check:owner-preview-db'], 'node scripts/owner-preview-db-preflight.cjs');
  assert.equal(pkg.scripts['init:owner-preview-db'], 'node scripts/owner-preview-initialize-db.cjs');
  assert.equal(pkg.scripts['test:owner-preview-db:step3213-3222'], 'node scripts/test-owner-preview-db-preflight-step3213-3222.cjs');
  assert.equal(pkg.scripts['validate:step3213-3222'], 'npm run test:owner-preview-db:step3213-3222');
  assert.match(pkg.scripts['validate:consolidated'], /validate:step3213-3222/);
});
check('Windows bootstrap checks both DBs before build and migrates the configured disposable databases', () => {
  const source = fs.readFileSync(path.join(root, 'owner-preview-tools', 'START-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
  assert.match(source, /npm run check:owner-preview-db/);
  assert.ok(source.indexOf('npm run check:owner-preview-db') < source.indexOf('npm run build'));
  assert.ok(source.indexOf('npm run build') < source.indexOf('npm run init:owner-preview-db'));
  assert.ok(source.indexOf('npm run init:owner-preview-db') < source.indexOf('npm run db:migrate'));
  assert.ok(source.includes('$env:DATABASE_URL = $db'));
  assert.ok(source.includes('$env:TEST_DATABASE_URL = $test'));
  assert.ok(source.includes('$env:DATABASE_URL = $test'));
  assert.ok(source.includes('npm run seed:admin'));
  assert.ok(source.indexOf('npm run seed:admin') < source.lastIndexOf('npm run db:migrate'));
  assert.ok(source.includes('Remove-Item Env:DATABASE_URL'));
  assert.ok(source.includes('Remove-Item Env:TEST_DATABASE_URL'));
  assert.match(source, /\.Trim\(/);
});
check('Windows preview launcher loads project credentials and restores the caller environment', () => {
  const source = fs.readFileSync(path.join(root, 'owner-preview-tools', 'RUN-OWNER-PREVIEW-WINDOWS.ps1'), 'utf8');
  for (const name of ['DATABASE_URL','TEST_DATABASE_URL','AUTH_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','ADMIN_NAME']) assert.ok(source.includes(name));
  assert.match(source, /npm run start/);
  assert.doesNotMatch(source, /npm run dev/);
  assert.match(source, /npm run check:owner-preview-db/);
  assert.match(source, /Test-Path '\.next\/BUILD_ID'/);
  assert.ok(source.indexOf('npm run check:owner-preview-db') < source.indexOf('npm run start'));
  assert.match(source, /SetEnvironmentVariable\(\$Name, \$Original\[\$Name\], 'Process'\)/);
});
console.log(`STEP3213-3222 Owner Preview DB preflight tests: ${passed}/11 PASS`);
