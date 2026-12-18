'use strict';
// Static security-contract tests for the request-scoped DB routing foundation.
const fs = require('node:fs');
const path = require('node:path');
const db = fs.readFileSync(path.join('src', 'lib', 'db.ts'), 'utf8');
const routesRoot = path.join('src', 'app', 'api');
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(p) : [p];
  });
}
const routes = walk(routesRoot).filter((file) => file.endsWith('route.ts'));
const wrappedRoutes = routes.filter((file) => /withRequestDatabaseMode\(/.test(fs.readFileSync(file, 'utf8')));
const expectedPrivateRoutes = routes.filter((file) => !file.endsWith(path.join('auth', 'login', 'route.ts')) && !file.endsWith(path.join('auth', 'logout', 'route.ts')) && !file.endsWith(path.join('settings', 'database-mode', 'route.ts')));
const checks = [
  ['database mode is a closed LIVE/TEST union', /type DatabaseMode = 'LIVE' \| 'TEST'/.test(db)],
  ['request context uses AsyncLocalStorage', /new AsyncLocalStorage<DatabaseMode>\(\)/.test(db)],
  ['default database mode is LIVE', /modeContext\.getStore\(\) \?\? 'LIVE'/.test(db)],
  ['TEST requires TEST_DATABASE_URL', /const testUrl = process\.env\.TEST_DATABASE_URL/.test(db)],
  ['TEST requires DATABASE_URL too', /if \(!liveUrl \|\| !testUrl\)/.test(db)],
  ['same database identity is rejected', /normalizedConnectionIdentity\(liveUrl\) === normalizedConnectionIdentity\(testUrl\)/.test(db)],
  ['TEST pool has a smaller independent pool limit', /mode === 'TEST' \? 5 : 20/.test(db)],
  ['transactions acquire clients from the active mode pool', /poolFor\(getDatabaseMode\(\)\)\.connect\(\)/.test(db)],
  ['client-controlled mode headers are not used', !/headers\(\).*x-database-mode|request\.headers\.get\(['"]x-database-mode/i.test(db)],
  ['all private API routes are wrapped; public auth and mode control remain excluded', expectedPrivateRoutes.length === 45 && wrappedRoutes.length === 45],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`API wrappers present: ${wrappedRoutes.length}/${routes.length}`);
console.log(`STEP3093-3102 DB mode foundation: ${checks.length - failed}/${checks.length} PASS`);
if (failed) process.exitCode = 1;
