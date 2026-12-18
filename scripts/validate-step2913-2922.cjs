'use strict';
const fs = require('node:fs');
const path = require('node:path');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
const util = fs.readFileSync(path.join(__dirname, 'migration-utils.cjs'), 'utf8');
const test = fs.readFileSync(path.join(__dirname, 'test-migration-preflight-step2913-2922.cjs'), 'utf8');
const checks = [
  ['migration inventory preflight helper exists', util.includes('function loadMigrationInventory(directory)')],
  ['empty migration inventory is rejected before database access', util.includes("No numbered migration files found.")],
  ['runner performs local preflight before credentials and database driver loading', runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('if (!process.env.DATABASE_URL)') && runner.indexOf("require('pg')") > runner.indexOf('if (!process.env.DATABASE_URL)')],
  ['runner loads inventory before connecting', runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('await client.connect()')],
  ['migration checksum guard remains intact', runner.includes('Checksum mismatch for')],
  ['migration rollback remains intact', runner.includes("await client.query('ROLLBACK')")],
  ['migration advisory lock remains intact', runner.includes('pg_advisory_lock') && runner.includes('pg_advisory_unlock')],
  ['preflight regression suite is wired into consolidated validation', pkg.scripts['validate:consolidated'].includes('validate:step2913-2922')],
  ['preflight regression suite tests no-connection-before-inventory behavior', test.includes('before opening PostgreSQL connection')],
  ['preflight regression command is configured', pkg.scripts['test:migration-preflight:step2913-2922'] === 'node scripts/test-migration-preflight-step2913-2922.cjs'],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`STEP2913-2922: ${passed}/${checks.length} checks passed.`);
if (passed !== checks.length) process.exitCode = 1;
