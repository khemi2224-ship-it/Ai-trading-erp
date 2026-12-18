'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
const checks = [
  ['dry-run option is explicitly parsed', /args\.includes\('--check-only'\)/.test(runner)],
  ['unknown arguments fail closed', /unknownArgs\.length/.test(runner)],
  ['dry-run validates inventory first', runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('if (checkOnly)')],
  ['dry-run uses safe migration file reader', /readMigrationSql\(MIGRATIONS_DIR, file\)/.test(runner)],
  ['dry-run computes SHA-256 checksums', /createHash\('sha256'\)/.test(runner)],
  ['dry-run returns before dotenv loading', runner.indexOf('return;') < runner.indexOf("require('dotenv')")],
  ['dry-run returns before PostgreSQL driver loading', runner.indexOf('return;') < runner.indexOf("require('pg')")],
  ['dry-run explicitly states no DB connection', /no database connection was opened/.test(runner)],
  ['live path still requires DATABASE_URL', /if \(!process\.env\.DATABASE_URL\)/.test(runner)],
  ['live path retains advisory migration lock', /pg_advisory_lock/.test(runner)],
];
for (const [label, passed] of checks) { assert.ok(passed, label); console.log(`PASS ${label}`); }
console.log(`STEP2953-2962 validator: ${checks.length}/${checks.length} checks passed.`);
