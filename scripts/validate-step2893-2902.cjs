'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const restore = fs.readFileSync(path.join(__dirname, 'restore-verify.sh'), 'utf8');
const backup = fs.readFileSync(path.join(__dirname, 'backup-db.sh'), 'utf8');
const test = fs.readFileSync(path.join(__dirname, 'test-backup-restore-safety-step2893-2902.cjs'), 'utf8');
const checks = [
  ['restore requires explicit source and staging URLs', /required=\([^\n]*DATABASE_URL[^\n]*STAGING_DATABASE_URL/.test(restore)],
  ['restore checks server-side database identity', restore.includes('current_database()') && restore.includes('inet_server_addr()') && restore.includes('inet_server_port()')],
  ['restore identity guard executes before S3 download', restore.indexOf('SOURCE_DB_ID') < restore.indexOf('aws s3 cp')],
  ['backup validates psql before work begins', backup.indexOf('command -v psql') < backup.indexOf('pg_dump --format')],
  ['focused regression test is wired into package scripts', pkg.scripts['test:backup-restore-safety:step2893-2902'] === 'node scripts/test-backup-restore-safety-step2893-2902.cjs'],
  ['release validator is wired into consolidated suite', pkg.scripts['validate:consolidated'].includes('validate:step2893-2902')],
  ['regression test covers same-server database collision', test.includes('identical server-side database identity')],
  ['regression test verifies no S3 access on refusal', test.includes('before any S3 download')],
  ['regression test covers unsafe object key and bucket inputs', test.includes('traversal-style backup object keys') && test.includes('invalid S3 bucket names')],
];
let passed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (ok) passed++; }
console.log(`STEP2893-2902: ${passed}/${checks.length} checks passed.`);
if (passed !== checks.length) process.exitCode = 1;
