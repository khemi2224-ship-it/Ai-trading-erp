'use strict';
const assert = require('node:assert/strict');
const { parseExpectedIdentity, inspectProductionDatabase } = require('./production-db-inspection.cjs');

const url = 'postgresql://erp:secret@db.example:5432/ai_trading_erp';
assert.deepEqual(parseExpectedIdentity(url), { database: 'ai_trading_erp', host: 'db.example', port: '5432' });
assert.throws(() => parseExpectedIdentity('mysql://erp:secret@db.example/db'), /PostgreSQL/);
assert.throws(() => parseExpectedIdentity('postgresql://erp@db.example/db'), /host, database, username, and password/);

function clientFactory({ database = 'ai_trading_erp', objects = [], connectError } = {}) {
  const calls = [];
  let ended = false;
  class FakeClient {
    async connect() { calls.push('connect'); if (connectError) throw connectError; }
    async query(sql) {
      calls.push(sql);
      if (sql.includes('current_database()')) return { rows: [{ database_name: database, server_address: '10.0.0.2', server_port: '5432' }] };
      if (sql.includes('pg_catalog.pg_class')) return { rows: objects };
      throw new Error('Unexpected query');
    }
    async end() { ended = true; }
  }
  return { Client: FakeClient, calls, ended: () => ended };
}

(async () => {
  const empty = clientFactory();
  const inspected = await inspectProductionDatabase({ connectionString: url, Client: empty.Client });
  assert.equal(inspected.verified, true);
  assert.equal(inspected.empty, true);
  assert.equal(inspected.inspectedObjectCount, 0);
  assert.equal(empty.ended(), true);
  assert.equal(empty.calls.filter(x => typeof x === 'string' && /^(CREATE|ALTER|DROP|TRUNCATE|INSERT|UPDATE|DELETE)/i.test(x.trim())).length, 0);

  const occupied = clientFactory({ objects: [{ object_name: 'customers', object_kind: 'r' }] });
  await assert.rejects(
    inspectProductionDatabase({ connectionString: url, Client: occupied.Client }),
    /not empty/
  );
  assert.equal(occupied.ended(), true);

  const wrongTarget = clientFactory({ database: 'another_database' });
  await assert.rejects(
    inspectProductionDatabase({ connectionString: url, Client: wrongTarget.Client }),
    /does not match/
  );
  assert.equal(wrongTarget.ended(), true);

  const failedConnection = clientFactory({ connectError: new Error('connection refused') });
  await assert.rejects(
    inspectProductionDatabase({ connectionString: url, Client: failedConnection.Client }),
    /connection refused/
  );
  assert.equal(failedConnection.ended(), false);
  console.log('PASS: production database inspection is read-only, verifies target identity, refuses non-empty targets, and closes successful connections.');
})().catch(error => { console.error(error); process.exitCode = 1; });
