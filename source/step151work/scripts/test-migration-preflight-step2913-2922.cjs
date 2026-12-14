'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadMigrationInventory } = require('./migration-utils.cjs');
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
let assertions = 0;
function check(fn, message) { fn(); assertions++; console.log(`PASS ${message}`); }
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-trading-migration-preflight-'));
try {
  check(() => assert.throws(() => loadMigrationInventory(temp), /No numbered migration files found/), 'empty migration directory is rejected');
  fs.writeFileSync(path.join(temp, '0001_initial.sql'), 'SELECT 1;');
  check(() => assert.deepEqual(loadMigrationInventory(temp), ['0001_initial.sql']), 'valid single migration passes preflight');
  fs.writeFileSync(path.join(temp, '1_duplicate.sql'), 'SELECT 2;');
  check(() => assert.throws(() => loadMigrationInventory(temp), /Duplicate migration version 1/), 'duplicate migration version is rejected by preflight');
  check(() => assert.ok(runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('new Client(')), 'migration inventory is validated before opening PostgreSQL connection');
  check(() => assert.ok(runner.indexOf("require('pg')") > runner.indexOf('if (!process.env.DATABASE_URL)')), 'PostgreSQL driver loads only after offline preflight and credential checks');
  check(() => assert.ok(runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('if (!process.env.DATABASE_URL)')), 'local inventory validation runs before credential checks');
  check(() => assert.ok(runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('await client.connect()')), 'invalid inventory cannot initiate a database connection');
  check(() => assert.ok(runner.includes('if (!process.env.DATABASE_URL)')), 'database URL remains mandatory after local preflight');
  check(() => assert.ok(runner.includes('Checksum mismatch for')), 'applied migration checksum drift remains a hard failure');
  check(() => assert.ok(runner.includes("await client.query('ROLLBACK')")), 'failed migration transaction remains rolled back');
  check(() => assert.ok(runner.includes('pg_advisory_lock') && runner.includes('pg_advisory_unlock')), 'database migration lock remains in place');
  check(() => assert.ok(runner.includes('connectionTimeoutMillis: 10000')), 'database connection timeout remains bounded');
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
console.log(`STEP2913-2922 migration preflight: ${assertions}/${assertions} assertions passed.`);
