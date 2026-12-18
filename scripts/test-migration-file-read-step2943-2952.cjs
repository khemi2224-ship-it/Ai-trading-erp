'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { loadMigrationInventory, readMigrationSql } = require('./migration-utils.cjs');
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
let assertions = 0;
function check(fn, label) { fn(); assertions++; console.log(`PASS ${label}`); }
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-trading-migration-read-'));
try {
  fs.writeFileSync(path.join(root, '001_valid.sql'), '\uFEFFSELECT 1;\r\n');
  check(() => assert.equal(readMigrationSql(root, '001_valid.sql'), 'SELECT 1;\r\n'), 'UTF-8 BOM is removed without changing SQL body');
  check(() => assert.throws(() => readMigrationSql(root, '../001_valid.sql'), /basename/), 'path traversal filename is rejected');
  check(() => assert.throws(() => readMigrationSql(root, 'sub/001_valid.sql'), /basename/), 'nested filename is rejected');
  check(() => assert.throws(() => readMigrationSql(root, '001_invalid.txt'), /Invalid migration filename/), 'non-migration filename is rejected');
  fs.writeFileSync(path.join(root, '002_empty.sql'), ' \n\t');
  check(() => assert.throws(() => readMigrationSql(root, '002_empty.sql'), /empty/), 'empty SQL migration is rejected');
  fs.writeFileSync(path.join(root, '003_nul.sql'), Buffer.from([0x53, 0x45, 0x4c, 0x00, 0x45, 0x43, 0x54]));
  check(() => assert.throws(() => readMigrationSql(root, '003_nul.sql'), /NUL byte/), 'NUL bytes are rejected');
  fs.writeFileSync(path.join(root, '004_bad_utf8.sql'), Buffer.from([0xc3, 0x28]));
  check(() => assert.throws(() => readMigrationSql(root, '004_bad_utf8.sql'), /valid UTF-8/), 'invalid UTF-8 is rejected');
  fs.writeFileSync(path.join(root, '005_target.sql'), 'SELECT 5;');
  fs.symlinkSync(path.join(root, '005_target.sql'), path.join(root, '006_link.sql'));
  check(() => assert.throws(() => readMigrationSql(root, '006_link.sql'), /regular file|symbolic link|ELOOP/), 'symlink cannot be read as a migration');
  check(() => assert.throws(() => loadMigrationInventory(path.join(root, '005_target.sql')), /real directory/), 'migration inventory requires a real directory');
  check(() => assert.ok(runner.includes('readMigrationSql(MIGRATIONS_DIR, file)')), 'migration runner uses safe file reader after inventory validation');
  check(() => assert.ok(runner.indexOf('loadMigrationInventory(MIGRATIONS_DIR)') < runner.indexOf('new Client(')), 'migration inventory preflight still precedes database connection');
} finally { fs.rmSync(root, { recursive: true, force: true }); }
const actualDir = path.join(__dirname, '..', 'migrations');
const actual = loadMigrationInventory(actualDir);
for (const file of actual) readMigrationSql(actualDir, file);
check(() => assert.ok(actual.length > 0), 'all real project migrations pass safe-read validation');
console.log(`STEP2943-2952 safe migration file reader: ${assertions}/${assertions} assertions passed.`);
