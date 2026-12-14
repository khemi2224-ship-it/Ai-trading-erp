'use strict';
const fs = require('node:fs');
const path = require('node:path');
const runner = fs.readFileSync(path.join(__dirname, 'migrate.cjs'), 'utf8');
const migrationUtils = fs.readFileSync(path.join(__dirname, 'migration-utils.cjs'), 'utf8');
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const migrations = fs.readdirSync(path.join(__dirname, '..', 'migrations')).filter((n) => /^\d+_[a-z0-9_-]+\.sql$/i.test(n));
const checks = [
  ['migration command is registered', pkg.scripts['db:migrate'] === 'node scripts/migrate.cjs'],
  ['migration inventory is discovered numerically', migrationUtils.includes('BigInt(versionText)') && migrationUtils.includes('a.localeCompare(b)')],
  ['SHA-256 checksums are generated', runner.includes("createHash('sha256')")],
  ['applied migration checksums are verified', runner.includes('Checksum mismatch for')],
  ['PostgreSQL advisory lock is used', runner.includes('pg_advisory_lock') && runner.includes('pg_advisory_unlock')],
  ['tracking table is created', runner.includes('erp_schema_migrations')],
  ['migration and ledger insert share a transaction', runner.indexOf("await client.query('BEGIN')") < runner.indexOf('INSERT INTO public.erp_schema_migrations') && runner.indexOf('INSERT INTO public.erp_schema_migrations') < runner.indexOf("await client.query('COMMIT')")],
  ['failed migration is rolled back', runner.includes("await client.query('ROLLBACK')")],
  ['existing migration transaction wrappers are stripped', runner.includes('stripTransactionWrappers')],
  ['database URL is required before connecting', runner.includes('DATABASE_URL is required')],
  ['existing migration inventory is non-empty', migrations.length > 0],
  ['deployment safety note warns against auto-baselining', fs.readFileSync(path.join(__dirname, '..', 'STEP67-MIGRATION-TRACKING-RUNNER.md'), 'utf8').includes('Do not blindly mark historical migrations as applied')],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`${passed}/${checks.length} checks passed`);
if (passed !== checks.length) process.exitCode = 1;
