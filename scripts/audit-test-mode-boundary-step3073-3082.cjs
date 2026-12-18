'use strict';
// STEP3073-3082: prove the scope of the Test/Live data boundary before
// implementing it. This audit intentionally does not pretend that a UI flag
// can isolate the existing database access layer.
const fs = require('node:fs');
const path = require('node:path');
const root = process.cwd();
function walk(dir) {
  const base = path.join(root, dir);
  if (!fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true }).flatMap((entry) => {
    const item = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(item) : [item];
  });
}
const sourceFiles = walk('src').filter((file) => /\.(ts|tsx|js|cjs)$/.test(file));
const source = sourceFiles.map((file) => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
const db = fs.readFileSync(path.join(root, 'src/lib/db.ts'), 'utf8');
const apiRoutes = walk('src/app/api').filter((file) => file.endsWith('/route.ts'));
const poolQueryCalls = (source.match(/\bpool\.(?:query|connect)\s*\(/g) || []).length;
const dbImports = sourceFiles.filter((file) => /from\s+['"][^'"]*lib\/db['"]/.test(fs.readFileSync(path.join(root, file), 'utf8'))).length;
const checks = [
  ['database module has a single shared PostgreSQL pool', /new Pool\(/.test(db) && /export const pool/.test(db)],
  ['no request-scoped database context is currently wired', !/AsyncLocalStorage|runWithDatabaseMode|withDatabaseMode/.test(source)],
  ['no explicit Test/Live database resolver exists', !/resolveDatabaseMode|TEST_DATABASE_URL|DATABASE_MODE/.test(source)],
  ['all API route files are included in the boundary inventory', apiRoutes.length === 47],
  ['database module import inventory is measurable', dbImports > 0],
  ['direct pool access inventory is measurable', poolQueryCalls > 0],
  ['existing login rate limiter uses shared database pool', /from ['"]\.\/db['"]/.test(fs.readFileSync(path.join(root, 'src/lib/login-rate-limit.ts'), 'utf8'))],
  ['Test Mode is not falsely advertised as implemented', !/test.?mode|demo.?mode|owner.?preview|preview.?mode/i.test(source)],
  ['no Test Mode schema or migration is currently present', !walk('migrations').some((file) => /test.?mode|demo.?mode|preview.?mode/i.test(file))],
  ['separate test database URL is not silently inferred from live DATABASE_URL', !/TEST_DATABASE_URL\s*\|\|\s*process\.env\.DATABASE_URL/.test(source)],
];
let failures = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failures++; }
console.log(`Inventory: ${apiRoutes.length} API route handlers; ${dbImports} source files import lib/db; ${poolQueryCalls} direct pool.query/connect call sites; ${sourceFiles.length} runtime source files scanned.`);
console.log(`STEP3073-3082 Test/Live boundary audit: ${checks.length - failures}/${checks.length} assertions passed.`);
console.log('IMPLEMENTATION BLOCKER: Test Mode requires request-scoped DB routing across every data access path, a separately provisioned TEST_DATABASE_URL, session-bound mode authorization, and isolated file/export storage.');
if (failures) process.exitCode = 1;
