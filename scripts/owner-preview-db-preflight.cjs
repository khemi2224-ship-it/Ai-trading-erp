#!/usr/bin/env node
'use strict';

const path = require('node:path');

function validateOwnerPreviewDatabaseNames(live, test) {
  if (!/(^|[-_])(dev|development|demo|preview|staging)([-_]|$)/i.test(live.database)) {
    throw new Error('DATABASE_URL database name must clearly identify a disposable dev/demo/preview/staging database.');
  }
  if (!/(^|[-_])(test|testing|preview)([-_]|$)/i.test(test.database)) {
    throw new Error('TEST_DATABASE_URL database name must clearly identify a disposable TEST/preview database.');
  }
  return true;
}

function parseDatabaseIdentity(raw, label) {
  if (typeof raw !== 'string' || !raw.trim()) throw new Error(`${label} is missing.`);
  let url;
  try { url = new URL(raw.trim()); } catch { throw new Error(`${label} is not a valid PostgreSQL URL.`); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error(`${label} must use postgres:// or postgresql://.`);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!url.hostname || !database) throw new Error(`${label} must include a hostname and database name.`);
  if (/(^|[-_])(prod|production|live)([-_]|$)/i.test(database)) {
    throw new Error(`${label} database name looks like production/live; use a disposable development or TEST database.`);
  }
  return {
    key: `${url.hostname.toLowerCase()}:${url.port || '5432'}/${database}`,
    host: url.hostname,
    port: url.port || '5432',
    database,
  };
}

async function main() {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const live = parseDatabaseIdentity(process.env.DATABASE_URL, 'DATABASE_URL');
  const test = parseDatabaseIdentity(process.env.TEST_DATABASE_URL, 'TEST_DATABASE_URL');
  if (live.key === test.key) throw new Error('DATABASE_URL and TEST_DATABASE_URL resolve to the same database identity.');
  validateOwnerPreviewDatabaseNames(live, test);

  const { Client } = require('pg');
  const serverIdentities = [];
  for (const [label, raw, expected] of [
    ['Development/auth database', process.env.DATABASE_URL, live],
    ['TEST business database', process.env.TEST_DATABASE_URL, test],
  ]) {
    const client = new Client({ connectionString: raw, connectionTimeoutMillis: 8000, statement_timeout: 8000 });
    try {
      await client.connect();
      await client.query('BEGIN READ ONLY');
      const result = await client.query("SELECT current_database() AS database_name, COALESCE(inet_server_addr()::text, 'local') AS server_address, COALESCE(inet_server_port()::text, 'local') AS server_port");
      const actual = result.rows[0];
      if (actual.database_name !== expected.database) throw new Error(`${label}: connected database name does not match the URL path.`);
      const serverIdentity = `${actual.database_name}|${actual.server_address}|${actual.server_port}`;
      serverIdentities.push(serverIdentity);
      console.log(`PASS ${label}: connected to ${actual.server_address}:${actual.server_port}/${actual.database_name}; read-only transaction verified.`);
      await client.query('ROLLBACK');
    } finally {
      await client.end().catch(() => {});
    }
  }
  if (serverIdentities[0] === serverIdentities[1]) throw new Error('Both URLs reached the same PostgreSQL server-side database identity.');
  console.log('PASS Database identities are distinct by server-side database, address and port. No schema or business data was changed.');
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`OWNER PREVIEW DATABASE PREFLIGHT FAILED: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { parseDatabaseIdentity, validateOwnerPreviewDatabaseNames };
