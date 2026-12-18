'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const restore = path.join(__dirname, 'restore-verify.sh');
const backup = path.join(__dirname, 'backup-db.sh');
const backupText = fs.readFileSync(path.join(__dirname, 'backup-db.sh'), 'utf8');
const restoreText = fs.readFileSync(restore, 'utf8');
let assertions = 0;
function check(value, message) { assert.equal(value, true, message); assertions++; }
check(/required=\([^\n]*DATABASE_URL[^\n]*STAGING_DATABASE_URL/.test(restoreText), 'restore requires both source and staging connection strings');
check(restoreText.includes('current_database()') && restoreText.includes('inet_server_addr()') && restoreText.includes('inet_server_port()'), 'restore compares PostgreSQL server-side database identity');
check(restoreText.indexOf('SOURCE_DB_ID') < restoreText.indexOf('aws s3 cp'), 'database identity is checked before downloading backup');
check(restoreText.includes('Could not verify source and staging database identities'), 'restore fails closed when identity cannot be verified');
check(restoreText.includes('same PostgreSQL database') && restoreText.includes('Refusing restore'), 'restore rejects identical database targets');
check(backupText.includes("command -v psql >/dev/null || { echo 'ERROR: psql is required to record backup metadata.'"), 'backup checks psql before creating or uploading backup');
check(backupText.includes('valid DNS-style S3 bucket name'), 'backup rejects malformed S3 bucket names before work');
check(restoreText.includes('safe backup object key under backups/postgres/'), 'restore restricts backup keys to the approved prefix');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-trading-restore-safety-'));
try {
  const bin = path.join(temp, 'bin');
  fs.mkdirSync(bin);
  const marker = path.join(temp, 'aws-was-called');
  const psqlMarker = path.join(temp, 'psql-was-called');
  const psql = path.join(bin, 'psql');
  const aws = path.join(bin, 'aws');
  fs.writeFileSync(psql, `#!/bin/sh\ntouch "${psqlMarker}"\necho "same-db|127.0.0.1|5432"\n`);
  fs.writeFileSync(aws, `#!/bin/sh\ntouch "${marker}"\n`);
  fs.chmodSync(psql, 0o755);
  fs.chmodSync(aws, 0o755);
  for (const cmd of ['openssl','pg_restore','sha256sum']) {
    const real = spawnSync('bash', ['-lc', `command -v ${cmd}`], { encoding: 'utf8' }).stdout.trim();
    if (real) fs.symlinkSync(real, path.join(bin, cmd));
    else { const stub = path.join(bin, cmd); fs.writeFileSync(stub, '#!/bin/sh\nexit 0\n'); fs.chmodSync(stub, 0o755); }
  }
  const env = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH}`,
    DATABASE_URL: 'postgres://prod-user:secret@db.example.com/prod',
    STAGING_DATABASE_URL: 'postgres://stage-user:secret@db.example.com/prod-copy',
    BACKUP_KEY: 'backups/postgres/test.dump.enc',
    BACKUP_ENC_KEY: 'test-encryption-key',
    BACKUP_SHA256: 'a'.repeat(64),
    S3_BUCKET: 'test-bucket',
  };
  const run = spawnSync('bash', [restore], { env, encoding: 'utf8' });
  check(run.status === 2, 'restore exits with safety error for identical server-side database identity');
  check((run.stderr + run.stdout).includes('same PostgreSQL database'), 'restore explains why identical database target was refused');
  check(!fs.existsSync(marker), 'restore refuses before any S3 download');
  fs.rmSync(psqlMarker, { force: true });
  const unsafeKey = spawnSync('bash', [restore], { env: { ...env, BACKUP_KEY: 'backups/postgres/../../prod.dump.enc' }, encoding: 'utf8' });
  check(unsafeKey.status === 2, 'restore rejects traversal-style backup object keys');
  check((unsafeKey.stderr + unsafeKey.stdout).includes('safe backup object key'), 'restore explains invalid backup object key');
  check(!fs.existsSync(psqlMarker) && !fs.existsSync(marker), 'unsafe backup key is rejected before database or S3 access');
  const unsafeBucket = spawnSync('bash', [restore], { env: { ...env, S3_BUCKET: 'Bad_Bucket' }, encoding: 'utf8' });
  check(unsafeBucket.status === 2, 'restore rejects invalid S3 bucket names');
  check(!fs.existsSync(psqlMarker) && !fs.existsSync(marker), 'invalid bucket is rejected before database or S3 access');
  const badBackupBucket = spawnSync('bash', [backup], { env: { ...env, S3_BUCKET: 'Bad_Bucket' }, encoding: 'utf8' });
  check(badBackupBucket.status === 2, 'backup rejects invalid S3 bucket before invoking backup tools');
  check((badBackupBucket.stderr + badBackupBucket.stdout).includes('valid DNS-style S3 bucket name'), 'backup reports invalid bucket configuration clearly');
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}
console.log(`STEP2893-2902 backup/restore safety: ${assertions}/${assertions} assertions passed.`);
