'use strict';
const assert = require('node:assert/strict');
const { createSetupService } = require('./setup-service.cjs');

const input = {
  businessDatabaseUrl: 'postgresql://erp:secret@db.internal:5432/ai_trading_erp',
  testDatabaseUrl: 'postgresql://erp:secret@db.internal:5432/ai_trading_test',
  confirmEmptyDatabase: true,
  confirmDatabaseName: 'ai_trading_erp',
  adminUsername: 'owner.admin',
  adminName: 'ERP Owner',
  adminPassword: 'A-long-unique-password-123!'
};
function makeService({ configured = false, saveFails = false } = {}) {
  let saved = configured;
  const configStore = {
    exists: () => saved,
    save: () => { if (saveFails) throw new Error('disk write failed'); saved = true; }
  };
  const Client = class {
    constructor({ connectionString }) { this.connectionString = connectionString; }
    async connect() {}
    async end() {}
    async query(sql) {
      if (sql.includes('current_database()')) {
        const database_name = new URL(this.connectionString).pathname.slice(1);
        return { rows: [{ database_name, server_address: '127.0.0.1', server_port: '5432' }] };
      }
      if (sql.includes('pg_catalog.pg_class')) return { rows: [] };
      if (sql.includes("SELECT id FROM roles")) return { rows: [{ id: 1 }] };
      return { rows: [], rowCount: 1 };
    }
  };
  return createSetupService({ Client, hashPassword: async () => '$2b$12$'+'x'.repeat(53), schemaSql: 'CREATE TABLE roles (id int);', configStore });
}
(async () => {
  await assert.rejects(() => makeService({ configured: true }).provision(input), /already configured/);
  await assert.rejects(() => makeService({ saveFails: true }).provision(input), /Database was initialized, but encrypted local configuration could not be saved/);
  const service = makeService();
  const result = await service.provision(input);
  assert.equal(result.configured, true);
  assert.equal(result.businessDatabase, 'ai_trading_erp');
  assert.equal(service.isConfigured(), true);
  console.log('PASS: setup service refuses configured state, surfaces config-save recovery state, and provisions successfully.');
})().catch(error => { console.error(error); process.exitCode = 1; });
