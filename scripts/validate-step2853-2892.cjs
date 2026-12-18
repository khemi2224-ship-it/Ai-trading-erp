'use strict';
const fs = require('node:fs');
const assert = require('node:assert/strict');
const read = (file) => fs.readFileSync(file, 'utf8');
const checks = [
  ['permission-policy declaration exposes the role-aware guard used by auth', /export declare function isRolePermissionAllowed\(roleCode: string, row: Record<string, unknown> \| null \| undefined, action: string\): boolean;/.test(read('src/lib/permission-policy.d.cts'))],
  ['auth imports and invokes the declared role-aware permission guard', /import \{ isRolePermissionAllowed/.test(read('src/lib/auth.ts')) && /isRolePermissionAllowed\(user\.roleCode/.test(read('src/lib/auth.ts'))],
  ['Profit & Loss totals retain bigint types through exact net-profit subtraction', /const incomeCents: bigint/.test(read('src/services/reports.service.ts')) && /const expenseCents: bigint/.test(read('src/services/reports.service.ts')) && /formatCents\(incomeCents-expenseCents\)/.test(read('src/services/reports.service.ts'))],
  ['consolidated validation includes this critical release gate', /validate:step2853-2892/.test(read('package.json'))],
];
let passed = 0;
for (const [label, ok] of checks) {
  try { assert.equal(ok, true); console.log(`PASS ${label}`); passed++; }
  catch { console.error(`FAIL ${label}`); }
}
console.log(`STEP2853-2892: ${passed}/${checks.length} checks passed.`);
if (passed !== checks.length) process.exitCode = 1;
