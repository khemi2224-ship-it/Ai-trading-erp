#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const session = fs.readFileSync(path.join(root, 'src/lib/database-mode-session.ts'), 'utf8');
const modeRoute = fs.readFileSync(path.join(root, 'src/app/api/settings/database-mode/route.ts'), 'utf8');
const db = fs.readFileSync(path.join(root, 'src/lib/db.ts'), 'utf8');
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { console.error(`FAIL ${name}: ${error.message}`); }
}
check('request mode is read only from the dedicated server cookie', () => {
  assert.match(session, /store\.get\(MODE_COOKIE\)\?\.value/);
  assert.doesNotMatch(session, /headers\(\)|request\.headers|searchParams|request\.json\(\)/);
});
check('mode cookie is cryptographically verified with fixed algorithm', () => {
  assert.match(session, /jwtVerify\(token, modeSecret\(\),\s*\{[\s\S]*?algorithms:\s*\['HS256'\]/);
});
check('mode token issuer and audience are pinned', () => {
  assert.match(session, /issuer:\s*MODE_ISSUER/);
  assert.match(session, /audience:\s*MODE_AUDIENCE/);
});
check('only TEST mode can be selected by a mode token', () => {
  assert.match(session, /payload\.mode !== 'TEST'/);
});
check('token identity and session version are revalidated against LIVE auth', () => {
  assert.match(session, /getSessionUser\(\)/);
  assert.match(session, /user\.userId !== payload\.userId/);
  assert.match(session, /user\.sessionVersion !== payload\.sessionVersion/);
});
check('invalid or tampered selector fails closed', () => {
  assert.match(session, /catch\s*\{\s*throw new Error\('Test Mode selection is invalid or expired/);
});
check('TEST mode requires isolated database check before use', () => {
  assert.match(session, /assertTestDatabaseIsolated\(\)/);
  assert.match(db, /assertTestDatabaseServerIsolated/);
});
check('mode change endpoint requires authenticated Super Admin', () => {
  assert.equal((modeRoute.match(/roleCode !== 'SUPER_ADMIN'/g) || []).length, 2);
  assert.match(modeRoute, /await setDatabaseModeCookie\(mode\)/);
});
check('Owner Preview cannot be switched to LIVE by API', () => {
  assert.match(modeRoute, /OWNER_PREVIEW_MODE === '1' && mode === 'LIVE'/);
  assert.match(session, /OWNER_PREVIEW_MODE === '1' && mode === 'LIVE'/);
});
check('TEST selector cookie remains HttpOnly and SameSite strict', () => {
  assert.match(session, /httpOnly:\s*true/);
  assert.match(session, /sameSite:\s*'strict'/);
});
console.log(`STEP3283-3292 mode-selector tamper-resistance checks: ${passed}/10 PASS`);
if (passed !== 10) process.exit(1);
