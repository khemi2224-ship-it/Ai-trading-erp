#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) files.push(full);
  }
}
walk(src);
const relative = (file) => path.relative(root, file).replaceAll(path.sep, '/');
const contents = new Map(files.map((file) => [relative(file), fs.readFileSync(file, 'utf8')]));
let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { console.error(`FAIL ${name}: ${error.message}`); }
}
const pgRuntimeImports = [...contents].filter(([file, text]) =>
  /(?:^|\n)\s*import\s+(?!type\b)[\s\S]{0,160}?from\s*['"]pg['"]|require\s*\(\s*['"]pg['"]\s*\)|import\s*\(\s*['"]pg['"]\s*\)/m.test(text)
).map(([file]) => file);
const poolConstructors = [...contents].filter(([file, text]) => /new\s+Pool\s*\(/.test(text)).map(([file]) => file);
const dbEnvReaders = [...contents].filter(([file, text]) => /process\.env\.(?:DATABASE_URL|TEST_DATABASE_URL)/.test(text)).map(([file]) => file);
check('Only central db module may import pg runtime', () => assert.deepEqual(pgRuntimeImports, ['src/lib/db.ts']));
check('Only central db module may instantiate PostgreSQL pools', () => assert.deepEqual(poolConstructors, ['src/lib/db.ts']));
check('Only central db module may read runtime database URLs', () => assert.deepEqual(dbEnvReaders, ['src/lib/db.ts']));
check('Service Pool annotations are type-only imports', () => {
  for (const name of ['paymentReversal','salesmanSettlement','advanceAdjustment','vendorPayment','customerReceipt']) {
    const text = contents.get(`src/services/${name}.service.ts`);
    assert.ok(text, `missing ${name} service`);
    assert.match(text, /^import type \{ Pool \} from 'pg';/);
  }
});
check('Central proxy selects pool from request-scoped mode', () => {
  const db = contents.get('src/lib/db.ts');
  assert.match(db, /modeContext\.getStore\(\) \?\? 'LIVE'/);
  assert.match(db, /poolFor\(getDatabaseMode\(\)\)/);
});
check('Central pool factory retains separate LIVE and TEST URLs', () => {
  const db = contents.get('src/lib/db.ts');
  assert.match(db, /mode === 'TEST' \? process\.env\.TEST_DATABASE_URL : process\.env\.DATABASE_URL/);
});
console.log(`STEP3273-3282 PostgreSQL pool-boundary checks: ${passed}/6 PASS`);
if (passed !== 6) process.exit(1);
