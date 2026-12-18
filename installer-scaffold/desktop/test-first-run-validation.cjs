'use strict';
const assert = require('node:assert/strict');
const { parsePostgresUrl, validateFirstRunInput } = require('./first-run-validation.cjs');

assert.equal(parsePostgresUrl('postgresql://erp:secret@localhost:5432/erp_dev', 'DB').database, 'erp_dev');
assert.throws(() => parsePostgresUrl('mysql://erp:secret@localhost/erp_dev', 'DB'), /PostgreSQL/);
assert.throws(() => parsePostgresUrl('postgresql://erp:secret@localhost/erp_live', 'DB'), /production\/live/);
assert.throws(() => validateFirstRunInput({}), /Development database URL is required/);
const valid = validateFirstRunInput({
  databaseUrl: 'postgresql://erp:secret@localhost:5432/erp_dev',
  testDatabaseUrl: 'postgresql://erp:secret@localhost:5432/erp_test',
  adminUsername: 'owner.admin',
  adminName: 'ERP Owner',
  adminPassword: 'A-long-unique-password-123!'
});
assert.equal(valid.adminUsername, 'owner.admin');
assert.equal(valid.authSecret.length >= 32, true);
assert.notEqual(valid.authSecret, 'A-long-unique-password-123!');
assert.throws(() => validateFirstRunInput({
  databaseUrl: 'postgresql://erp:secret@localhost:5432/erp_dev',
  testDatabaseUrl: 'postgresql://erp:secret@localhost:5432/erp_dev',
  adminUsername: 'owner.admin', adminName: 'ERP Owner', adminPassword: 'A-long-unique-password-123!'
}), /must be different/);
assert.throws(() => validateFirstRunInput({
  databaseUrl: 'postgresql://erp:secret@localhost:5432/erp_dev',
  testDatabaseUrl: 'postgresql://erp:secret@localhost:5432/erp_test',
  adminUsername: 'x', adminName: 'ERP Owner', adminPassword: 'A-long-unique-password-123!'
}), /username/);
console.log('PASS: first-run input validation and safety boundary tests.');
