#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const db = fs.readFileSync(path.join(root, 'src/lib/db.ts'), 'utf8');
const session = fs.readFileSync(path.join(root, 'src/lib/database-mode-session.ts'), 'utf8');
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { console.error(`FAIL ${name}: ${error.message}`); }
}
check('Runtime TEST isolation performs server-side identity query', () => {
  assert.match(db, /export async function assertTestDatabaseServerIsolated/);
  assert.match(db, /SELECT current_database\(\) AS database_name, inet_server_addr\(\)::text AS server_address, inet_server_port\(\) AS server_port/);
});
check('Both LIVE and TEST pools are independently queried', () => {
  assert.match(db, /poolFor\('LIVE'\)\.connect\(\)/);
  assert.match(db, /poolFor\('TEST'\)\.connect\(\)/);
  assert.match(db, /Promise\.all\(\[/);
});
check('Same server-side database identity is rejected', () => {
  assert.match(db, /liveIdentity\.database_name === testIdentity\.database_name/);
  assert.match(db, /liveIdentity\.server_address === testIdentity\.server_address/);
  assert.match(db, /liveIdentity\.server_port === testIdentity\.server_port/);
  assert.match(db, /both database URLs resolve to the same PostgreSQL database/);
});
check('Missing identity rows fail closed', () => assert.match(db, /if \(!liveIdentity \|\| !testIdentity\) throw new Error/));
check('Database clients are released even when connect/query fails', () => {
  assert.match(db, /let live: PoolClient \| undefined/);
  assert.match(db, /let test: PoolClient \| undefined/);
  assert.match(db, /live\?\.release\(\)/);
  assert.match(db, /test\?\.release\(\)/);
});
check('Isolation check failure clears cached promise for safe retry', () => assert.match(db, /globalForPg\.testIsolationCheck = undefined/));
check('TEST request context awaits server-side isolation before handler', () => {
  assert.match(db, /if \(mode === 'TEST'\) await assertTestDatabaseServerIsolated\(\);\s*return modeContext\.run\(mode, fn\)/);
});
check('Signed TEST selector still performs TEST isolation before acceptance', () => {
  assert.match(session, /assertTestDatabaseIsolated\(\);\s*return 'TEST'/);
});
console.log(`STEP3263-3272 runtime server-identity checks: ${passed}/8 PASS`);
if (passed !== 8) process.exit(1);
