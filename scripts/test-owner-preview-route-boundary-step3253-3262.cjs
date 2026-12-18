#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const apiRoot = path.join(root, 'src/app/api');
function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file, out);
    else if (entry.name === 'route.ts') out.push(file);
  }
  return out;
}
const routes = walk(apiRoot);
const rel = file => path.relative(root, file).split(path.sep).join('/');
const controlPlane = new Set([
  'src/app/api/auth/login/route.ts',
  'src/app/api/auth/logout/route.ts',
  'src/app/api/settings/database-mode/route.ts',
]);
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { console.error(`FAIL ${name}: ${error.message}`); }
}
check('API route inventory is non-empty and control-plane exceptions are exact', () => {
  assert.ok(routes.length > 0);
  const actual = new Set(routes.map(rel).filter(file => controlPlane.has(file)));
  assert.deepEqual([...actual].sort(), [...controlPlane].sort());
});
check('Every business API route imports and applies the signed database-mode wrapper', () => {
  const business = routes.filter(file => !controlPlane.has(rel(file)));
  assert.equal(business.length, 45, `expected 45 business routes, found ${business.length}`);
  for (const file of business) {
    const source = fs.readFileSync(file, 'utf8');
    assert.match(source, /import\s*\{[^}]*withRequestDatabaseMode[^}]*\}\s*from\s*['"]@\/lib\/database-mode-session['"]/,
      `${rel(file)} missing wrapper import`);
    const exported = [...source.matchAll(/export\s+(?:const|async\s+function)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map(m => m[1]);
    assert.ok(exported.length > 0, `${rel(file)} has no exported HTTP handler`);
    for (const method of exported) {
      const wrappedConst = new RegExp(`export\\s+const\\s+${method}\\s*=\\s*withRequestDatabaseMode\\s*\\(`).test(source);
      const wrappedFunction = new RegExp(`export\\s+const\\s+${method}\\s*=\\s*withRequestDatabaseMode\\s*\\(\\s*async`).test(source);
      assert.ok(wrappedConst || wrappedFunction, `${rel(file)} ${method} is not wrapped`);
    }
  }
});
check('Control-plane endpoints remain explicitly outside business TEST routing', () => {
  for (const file of controlPlane) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(source, /withRequestDatabaseMode\s*\(/, `${file} unexpectedly wrapped`);
  }
  const modeRoute = fs.readFileSync(path.join(root, 'src/app/api/settings/database-mode/route.ts'), 'utf8');
  assert.match(modeRoute, /Control-plane endpoint: always uses LIVE authentication/);
});
check('Preview TEST default and LIVE lock remain runtime-enforced', () => {
  const session = fs.readFileSync(path.join(root, 'src/lib/database-mode-session.ts'), 'utf8');
  const route = fs.readFileSync(path.join(root, 'src/app/api/settings/database-mode/route.ts'), 'utf8');
  assert.match(session, /OWNER_PREVIEW_MODE === '1'[\s\S]*?assertTestDatabaseIsolated\(\)[\s\S]*?return 'TEST'/);
  assert.match(session, /OWNER_PREVIEW_MODE === '1' && mode === 'LIVE'/);
  assert.match(route, /OWNER_PREVIEW_MODE === '1' && mode === 'LIVE'[\s\S]*?status: 403/);
});
console.log(`STEP3253-3262 Owner Preview route-boundary checks: ${passed}/4 PASS`);
if (passed !== 4) process.exit(1);
