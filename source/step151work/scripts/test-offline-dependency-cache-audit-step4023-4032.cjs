'use strict';
const assert = require('node:assert/strict');
const { analyzeLockfile } = require('./offline-dependency-cache-audit-step4023-4032.cjs');
const lock = { packages: {
  '': { name: 'ai-trading-erp' },
  'node_modules/next': { version: '15.1.0', resolved: 'https://registry.npmjs.org/next/-/next-15.1.0.tgz' },
  'node_modules/zod': { version: '3.25.76', resolved: 'https://registry.npmjs.org/zod/-/zod-3.25.76.tgz' },
  'node_modules/local-package': { version: '1.0.0', link: true },
} };
const checks = [];
function check(label, fn) { try { fn(); checks.push([label, true]); } catch (e) { checks.push([label, false, e.message]); } }
check('root lockfile entry is excluded', () => assert.equal(analyzeLockfile(lock, []).lockedRegistryPackages, 2));
check('link entries without resolved URL are excluded', () => assert.equal(analyzeLockfile(lock, []).lockedRegistryPackages, 2));
check('empty cache reports every registry package missing', () => { const r = analyzeLockfile(lock, []); assert.equal(r.cachedPackages, 0); assert.equal(r.missingPackages, 2); });
check('exact cached URL is recognized', () => assert.equal(analyzeLockfile(lock, ['make-fetch-happen:https://registry.npmjs.org/next/-/next-15.1.0.tgz']).cachedPackages, 1));
check('partial URL does not count as a cache hit', () => assert.equal(analyzeLockfile(lock, ['https://registry.npmjs.org/next']).cachedPackages, 0));
check('both exact tarballs produce zero missing packages', () => assert.equal(analyzeLockfile(lock, ['cache:https://registry.npmjs.org/next/-/next-15.1.0.tgz', 'cache:https://registry.npmjs.org/zod/-/zod-3.25.76.tgz']).missingPackages, 0));
check('missing package names are preserved', () => assert.deepEqual(analyzeLockfile(lock, []).missingNames, ['node_modules/next', 'node_modules/zod']));
check('null lockfile input is handled safely', () => assert.equal(analyzeLockfile(null, []).lockedRegistryPackages, 0));
check('non-array cache input is treated as empty', () => assert.equal(analyzeLockfile(lock, null).missingPackages, 2));
check('duplicate cache entries do not inflate cached count', () => assert.equal(analyzeLockfile(lock, ['https://registry.npmjs.org/next/-/next-15.1.0.tgz', 'https://registry.npmjs.org/next/-/next-15.1.0.tgz']).cachedPackages, 1));
for (const [label, ok, err] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${err ? `: ${err}` : ''}`);
console.log(`STEP4023-4032 offline dependency cache audit tests: ${checks.filter((x) => x[1]).length}/${checks.length} PASS; ${checks.filter((x) => !x[1]).length} FAIL.`);
if (checks.some((x) => !x[1])) process.exit(1);
