'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { migrationFiles, loadMigrationInventory, stripTransactionWrappers } = require('./migration-utils.cjs');
let assertions = 0;
function check(fn, message) { fn(); assertions++; console.log(`PASS ${message}`); }
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-trading-migrations-'));
try {
  for (const name of ['010_tenth.sql','002_second.sql','001_first.sql','README.md','bad-name.txt','003_valid-name_2.sql']) fs.writeFileSync(path.join(temp, name), '-- test\n');
  check(() => assert.deepEqual(migrationFiles(temp), ['001_first.sql','002_second.sql','003_valid-name_2.sql','010_tenth.sql']), 'migration files are filtered and sorted by numeric version');
  fs.writeFileSync(path.join(temp, '1_duplicate-leading-zero.sql'), '-- duplicate version\n');
  check(() => assert.throws(() => migrationFiles(temp), /Duplicate migration version 1/), 'leading-zero aliases cannot duplicate an applied version');
  fs.unlinkSync(path.join(temp, '1_duplicate-leading-zero.sql'));
  fs.writeFileSync(path.join(temp, '002_another.sql'), '-- duplicate version\n');
  check(() => assert.throws(() => migrationFiles(temp), /Duplicate migration version 2/), 'two migrations cannot share the same numeric version');
  fs.unlinkSync(path.join(temp, '002_another.sql'));
  fs.writeFileSync(path.join(temp, 'not-numbered.sql'), '-- invalid migration name\n');
  check(() => assert.throws(() => migrationFiles(temp), /Invalid migration filename/), 'malformed SQL migration filenames fail closed');
  fs.unlinkSync(path.join(temp, 'not-numbered.sql'));
  fs.mkdirSync(path.join(temp, '004_migration_folder.sql'));
  check(() => assert.throws(() => migrationFiles(temp), /regular file/), 'SQL-named directories cannot enter the migration inventory');
  fs.rmdirSync(path.join(temp, '004_migration_folder.sql'));
  fs.writeFileSync(path.join(temp, '005_link.sql'), '-- target\n');
  fs.symlinkSync(path.join(temp, '005_link.sql'), path.join(temp, '006_symlink.sql'));
  check(() => assert.throws(() => migrationFiles(temp), /regular file/), 'symbolic-link migrations are rejected');
  fs.unlinkSync(path.join(temp, '006_symlink.sql'));
  fs.unlinkSync(path.join(temp, '005_link.sql'));
} finally { fs.rmSync(temp, { recursive: true, force: true }); }
check(() => assert.equal(stripTransactionWrappers('-- header\nBEGIN;\nSELECT 1;\nCOMMIT;').trim(), '-- header\nSELECT 1;'), 'standalone outer transaction wrappers are stripped');
check(() => assert.equal(stripTransactionWrappers('SELECT \'BEGIN; COMMIT;\';'), 'SELECT \'BEGIN; COMMIT;\';'), 'transaction keywords inside SQL string literals remain unchanged');
check(() => assert.equal(stripTransactionWrappers('-- BEGIN; is documented\nSELECT 1;\nCOMMIT;').trim(), '-- BEGIN; is documented\nSELECT 1;'), 'commented transaction examples are not mistaken for executable wrappers');
check(() => assert.throws(() => migrationFiles('/path/that/does/not/exist'), /ENOENT/), 'missing migration directory fails explicitly');
const actual = migrationFiles(path.join(__dirname, '..', 'migrations'));
check(() => assert.ok(actual.length >= 20), 'real project migration directory is discoverable');
check(() => assert.equal(new Set(actual.map((name) => BigInt(name.match(/^(\d+)_/)[1]).toString())).size, actual.length), 'all existing project migration versions are unique');
console.log(`STEP2903-2912 migration utility tests: ${assertions}/${assertions} assertions passed.`);
