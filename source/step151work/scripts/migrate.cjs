#!/usr/bin/env node
'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const { loadMigrationInventory, readMigrationSql, stripTransactionWrappers } = require('./migration-utils.cjs');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');
const LOCK_KEY = 'AI_TRADING_ERP_MIGRATIONS_V1';

async function main() {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check-only');
  const jsonOutput = args.includes('--json');
  const unknownArgs = args.filter((arg) => arg !== '--check-only' && arg !== '--json');
  if (unknownArgs.length) throw new Error(`Unknown migration option(s): ${unknownArgs.join(', ')}. Supported: --check-only [--json].`);
  if (jsonOutput && !checkOnly) throw new Error('--json is supported only with --check-only. No database was changed.');

  // Validate and safely read the complete local inventory before requiring
  // credentials or opening a database connection.
  const files = loadMigrationInventory(MIGRATIONS_DIR);
  if (checkOnly) {
    const manifest = files.map((file) => {
      const raw = readMigrationSql(MIGRATIONS_DIR, file);
      const checksum = crypto.createHash('sha256').update(raw).digest('hex');
      return { name: file, checksum };
    });
    if (jsonOutput) {
      console.log(JSON.stringify({ status: 'passed', databaseConnected: false, count: manifest.length, migrations: manifest }, null, 2));
    } else {
      for (const item of manifest) console.log(`CHECK ${item.name} ${item.checksum}`);
      console.log(`Migration preflight passed. ${manifest.length} file(s) checked; no database connection was opened.`);
    }
    return;
  }
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required. No database was changed.');
  }
  // Load the database driver only after local preflight and configuration checks.
  const { Client } = require('pg');
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  await client.connect();
  let locked = false;
  try {
    await client.query('SELECT pg_advisory_lock(hashtext($1))', [LOCK_KEY]);
    locked = true;
    await client.query(`CREATE TABLE IF NOT EXISTS public.erp_schema_migrations (
      migration_name VARCHAR(200) PRIMARY KEY,
      checksum CHAR(64) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);

    for (const file of files) {
      const raw = readMigrationSql(MIGRATIONS_DIR, file);
      const checksum = crypto.createHash('sha256').update(raw).digest('hex');
      const existing = await client.query(
        'SELECT checksum FROM public.erp_schema_migrations WHERE migration_name = $1', [file]
      );

      if (existing.rowCount) {
        if (existing.rows[0].checksum.trim() !== checksum) {
          throw new Error(`Checksum mismatch for ${file}. Do not edit an applied migration; create a new migration instead.`);
        }
        console.log(`SKIP ${file} (already applied; checksum verified)`);
        continue;
      }

      await client.query('BEGIN');
      try {
        await client.query(stripTransactionWrappers(raw));
        await client.query(
          'INSERT INTO public.erp_schema_migrations (migration_name, checksum) VALUES ($1, $2)',
          [file, checksum]
        );
        await client.query('COMMIT');
        console.log(`APPLIED ${file}`);
      } catch (error) {
        await client.query('ROLLBACK');
        throw new Error(`Migration ${file} failed and was rolled back: ${error.message}`);
      }
    }
    console.log(`Migration run complete. ${files.length} migration file(s) checked.`);
  } finally {
    if (locked) await client.query('SELECT pg_advisory_unlock(hashtext($1))', [LOCK_KEY]).catch(() => {});
    await client.end();
  }
}

main().catch((error) => {
  console.error(`Migration runner stopped: ${error.message}`);
  process.exitCode = 1;
});
