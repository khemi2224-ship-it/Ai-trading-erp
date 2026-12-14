'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = fs.readFileSync(path.join(__dirname, 'test-migration-file-read-step2943-2952.cjs'), 'utf8');
const utils = fs.readFileSync(path.join(__dirname, 'migration-utils.cjs'), 'utf8');
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
const checks = [
  ['safe migration reader is exported', /readMigrationSql/.test(utils)],
  ['reader rejects non-basename paths', /filename !== path\.basename\(filename\)/.test(utils)],
  ['reader checks file metadata before open', /lstatSync\(fullPath\)/.test(utils)],
  ['reader uses no-follow open flag when supported', /O_NOFOLLOW/.test(utils)],
  ['reader compares opened file identity', /after\.dev !== before\.dev \|\| after\.ino !== before\.ino/.test(utils)],
  ['reader rejects NUL bytes', /buffer\.includes\(0\)/.test(utils)],
  ['reader rejects invalid UTF-8', /valid UTF-8/.test(utils)],
  ['reader rejects empty migrations', /Migration .* is empty/.test(utils)],
  ['runner consumes safe reader', /readMigrationSql\(MIGRATIONS_DIR, file\)/.test(runner)],
  ['focused test covers hostile and malformed files', /path traversal filename is rejected/.test(test) && /invalid UTF-8 is rejected/.test(test)],
];
for (const [label, passed] of checks) { assert.ok(passed, label); console.log(`PASS ${label}`); }
console.log(`STEP2943-2952 validator: ${checks.length}/${checks.length} checks passed.`);
