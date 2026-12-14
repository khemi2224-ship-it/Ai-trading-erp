#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { parseDatabaseIdentity, validateOwnerPreviewDatabaseNames } = require('./owner-preview-db-preflight.cjs');
const CORE_TABLES = [
  'company_settings', 'roles', 'users', 'user_permissions', 'chart_of_accounts',
  'journal_entries', 'journal_lines', 'customers', 'vendors', 'warehouses',
  'products', 'sales_invoices', 'purchase_invoices', 'sales_returns',
  'purchase_returns', 'cash_bank_accounts', 'cheques', 'expenses',
];

async function main() {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  const liveUrl = process.env.DATABASE_URL;
  const testUrl = process.env.TEST_DATABASE_URL;
  const live = parseDatabaseIdentity(liveUrl, 'DATABASE_URL');
  const test = parseDatabaseIdentity(testUrl, 'TEST_DATABASE_URL');
  validateOwnerPreviewDatabaseNames(live, test);
  if (live.key === test.key) throw new Error('Development and TEST database URLs identify the same database.');

  const { Client } = require('pg');
  const targets = [
    { label: 'Development/auth', url: liveUrl, expected: live },
    { label: 'TEST business', url: testUrl, expected: test },
  ];
  const connected = [];
  try {
    for (const target of targets) {
      const client = new Client({ connectionString: target.url, connectionTimeoutMillis: 8000, statement_timeout: 15000 });
      await client.connect();
      const identity = await client.query("SELECT current_database() AS database_name, COALESCE(inet_server_addr()::text, 'local') AS server_address, COALESCE(inet_server_port()::text, 'local') AS server_port");
      const row = identity.rows[0];
      if (row.database_name !== target.expected.database) throw new Error(`${target.label}: connected database name does not match configured URL.`);
      target.serverIdentity = `${row.database_name}|${row.server_address}|${row.server_port}`;
      target.client = client;
      connected.push(target);
    }
    if (connected[0].serverIdentity === connected[1].serverIdentity) {
      throw new Error('Development and TEST URLs reached the same PostgreSQL server-side database identity.');
    }

    // Inspect both targets before making any change to either one.
    for (const target of connected) {
      const result = await target.client.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'");
      const existing = new Set(result.rows.map((row) => row.table_name));
      target.tableCount = existing.size;
      target.needsBaseSchema = existing.size === 0;
      if (existing.size > 0) {
        const missing = CORE_TABLES.filter((name) => !existing.has(name));
        if (missing.length) throw new Error(`${target.label}: database is not empty but core ERP tables are missing (${missing.join(', ')}). No schema was changed.`);
      }
    }

    const schemaPath = path.join(__dirname, '..', 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');
    if (!schemaSql.trim()) throw new Error('schema.sql is empty.');
    for (const target of connected) {
      if (!target.needsBaseSchema) {
        console.log(`SKIP ${target.label}: ${target.tableCount} public tables already exist; core schema verified and existing data preserved.`);
        continue;
      }
      await target.client.query('BEGIN');
      try {
        await target.client.query(schemaSql);
        await target.client.query('COMMIT');
        console.log(`INITIALIZED ${target.label}: base schema applied transactionally to an empty disposable database.`);
      } catch (error) {
        await target.client.query('ROLLBACK').catch(() => {});
        throw new Error(`${target.label}: base schema failed and transaction was rolled back: ${error.message}`);
      }
    }
    console.log('Owner Preview base-schema initialization complete. No tables were dropped or truncated.');
  } finally {
    await Promise.all(connected.map((target) => target.client.end().catch(() => {})));
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(`OWNER PREVIEW DATABASE INITIALIZATION FAILED: ${error.message}`);
    process.exitCode = 1;
  });
}

module.exports = { CORE_TABLES };
