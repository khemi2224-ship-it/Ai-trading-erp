'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const backup = fs.readFileSync(path.join(__dirname, 'backup-db.sh'), 'utf8');
const restore = fs.readFileSync(path.join(__dirname, 'restore-verify.sh'), 'utf8');
const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
const checks = [
  ['backup requires database, encryption key and bucket', ['DATABASE_URL','BACKUP_ENC_KEY','S3_BUCKET'].every(x => backup.includes(x))],
  ['backup uses restrictive temporary workspace and cleanup trap', backup.includes('mktemp -d') && backup.includes('trap cleanup EXIT')],
  ['backup uses custom-format pg_dump', backup.includes('--format=custom')],
  ['backup encrypts with PBKDF2 and 250000 iterations', backup.includes('-pbkdf2 -iter 250000')],
  ['backup computes SHA-256 and stores object metadata', backup.includes('sha256sum') && backup.includes('--metadata')],
  ['backup log schema supports checksum and status', /CREATE TABLE backup_logs[\s\S]*checksum_sha256[\s\S]*status/.test(schema)],
  ['backup log is written only after successful S3 upload', backup.indexOf('aws s3 cp') < backup.indexOf('INSERT INTO backup_logs')],
  ['restore requires explicit staging database', restore.includes('STAGING_DATABASE_URL')],
  ['restore refuses source database target using server-side identity comparison', restore.includes('SOURCE_DB_ID') && restore.includes('STAGING_DB_ID') && restore.includes('same PostgreSQL database')],
  ['restore requires a trusted SHA-256 value', /required=\([^\n]*BACKUP_SHA256/.test(restore) && restore.includes('BACKUP_SHA256 must be the 64-character SHA-256')],
  ['restore rejects malformed SHA-256 values', restore.includes('^[A-Fa-f0-9]{64}$')],
  ['restore refuses checksum mismatch before decryption', restore.indexOf('SHA-256 mismatch') < restore.indexOf('openssl enc -d')],
  ['restore tests archive before applying', restore.includes('pg_restore --list')],
  ['restore uses fail-fast pg_restore to staging', restore.includes('--exit-on-error -d "$STAGING_DATABASE_URL"')],
  ['restore checks posted journal debit-credit balance', restore.includes("je.status = 'POSTED'")],
  ['restore uses source connection only for read-only identity verification', restore.includes('psql "$DATABASE_URL"') && restore.includes('current_database()') && !restore.includes('UPDATE backup_logs') && !restore.includes('INSERT INTO backup_logs')],
  ['both scripts clean temporary files on exit', backup.includes('trap cleanup EXIT') && restore.includes('trap cleanup EXIT')],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`${passed}/${checks.length} checks passed`);
if (passed !== checks.length) process.exitCode = 1;
