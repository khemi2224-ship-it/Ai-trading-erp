'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { ensureLoginRateLimitStorage, CREATE_TABLE_SQL, CREATE_INDEX_SQL } = require('./runtime-db-maintenance.cjs');

function fakeClientFactory({ failAt = null } = {}) {
  const instances = [];
  class Client {
    constructor(options) { this.options = options; this.queries = []; this.connected = false; instances.push(this); }
    async connect() { this.connected = true; }
    async query(sql) {
      this.queries.push(sql);
      if (failAt === sql) throw new Error('synthetic query failure');
      return { rows: [], rowCount: 0 };
    }
    async end() { this.connected = false; }
  }
  return { Client, instances };
}

(async () => {
  const { Client, instances } = fakeClientFactory();
  const result = await ensureLoginRateLimitStorage({
    Client,
    connectionStrings: ['postgres://live', 'postgres://test', 'postgres://live'],
  });
  assert.deepEqual(result, { databasesUpdated: 2 });
  assert.equal(instances.length, 2, 'duplicate connection strings are migrated once');
  for (const client of instances) {
    assert.deepEqual(client.queries, [CREATE_TABLE_SQL, CREATE_INDEX_SQL]);
    assert.equal(client.connected, false, 'client closes after migration');
    assert.equal(client.options.application_name, 'AI-TRADING-ERP-login-storage-migration');
  }
  assert.match(CREATE_TABLE_SQL, /CREATE TABLE IF NOT EXISTS public\.login_attempt_limits/);
  assert.match(CREATE_TABLE_SQL, /CHECK \(attempt_count >= 0\)/);
  assert.match(CREATE_INDEX_SQL, /CREATE INDEX IF NOT EXISTS login_attempt_limits_updated_at_idx/);

  const schema = fs.readFileSync(path.resolve(__dirname, '../../schema.sql'), 'utf8');
  assert.match(schema, /CREATE TABLE IF NOT EXISTS public\.login_attempt_limits/);
  const main = fs.readFileSync(path.resolve(__dirname, 'main.js'), 'utf8');
  assert.ok(main.indexOf('await ensureLoginRateLimitStorage') < main.indexOf('serverProcess=spawn'),
    'startup migration must execute before server process launch');

  const broken = fakeClientFactory({ failAt: CREATE_TABLE_SQL });
  await assert.rejects(() => ensureLoginRateLimitStorage({ Client: broken.Client, connectionStrings: ['postgres://live'] }), /synthetic query failure/);
  assert.equal(broken.instances[0].connected, false, 'client closes on failed migration');

  await assert.rejects(() => ensureLoginRateLimitStorage({ Client, connectionStrings: [] }), /connection strings are required/);
  console.log('PASS: STEP4033-4042 login rate-limit first-run/startup database migration tests');
})().catch(error => { console.error(error); process.exitCode = 1; });
