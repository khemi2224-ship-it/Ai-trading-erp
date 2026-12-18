'use strict';
const assert = require('node:assert/strict');
const { parsePostgresUrl, validateFirstRunInput, parseProductionPostgresUrl, validateProductionFirstRunInput } = require('./first-run-validation.cjs');

assert.equal(parsePostgresUrl('postgresql://erp:secret@localhost:5432/erp_dev', 'DB').database, 'erp_dev');
assert.throws(() => parsePostgresUrl('mysql://erp:secret@localhost/erp_dev', 'DB'), /postgres/i);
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

assert.equal(parseProductionPostgresUrl('postgresql://erp:secret@db.internal:5432/ai_trading_erp').database, 'ai_trading_erp');
const productionInput = {
  businessDatabaseUrl: 'postgresql://erp:secret@db.internal:5432/ai_trading_erp',
  testDatabaseUrl: 'postgresql://erp:secret@db.internal:5432/ai_trading_test',
  confirmEmptyDatabase: true,
  confirmDatabaseName: 'ai_trading_erp',
  adminUsername: 'owner.admin',
  adminName: 'ERP Owner',
  adminPassword: 'A-long-unique-password-123!'
};
const production = validateProductionFirstRunInput(productionInput);
assert.equal(production.businessDatabaseUrl.includes('ai_trading_erp'), true);
assert.equal(production.requiresServerSideEmptyDatabaseInspection, true);
assert.equal(production.authSecret.length >= 32, true);
assert.throws(() => validateProductionFirstRunInput({ ...productionInput, confirmEmptyDatabase: false }), /Explicit confirmation/);
assert.throws(() => validateProductionFirstRunInput({ ...productionInput, confirmDatabaseName: 'wrong_db' }), /exact business database name/);
assert.throws(() => validateProductionFirstRunInput({ ...productionInput, testDatabaseUrl: productionInput.businessDatabaseUrl }), /must be different/);
assert.throws(() => validateProductionFirstRunInput({ ...productionInput, testDatabaseUrl: 'postgresql://erp:secret@db.internal:5432/ai_trading_dev' }), /TEST database name/);
assert.throws(() => validateProductionFirstRunInput({ ...productionInput, businessDatabaseUrl: 'mysql://erp:secret@db.internal/ai_trading_erp' }), /postgres/i);
console.log('PASS: preview and production first-run validation; production requires typed target confirmation.');
