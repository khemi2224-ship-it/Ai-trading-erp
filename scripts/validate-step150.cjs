'use strict';
const fs = require('node:fs');
const policy = fs.readFileSync('src/lib/permission-policy.cjs','utf8');
const auth = fs.readFileSync('src/lib/auth.ts','utf8');
const route = fs.readFileSync('src/app/api/bank-reconciliation/route.ts','utf8');
const reopen = fs.readFileSync('src/app/api/bank-reconciliation/[id]/reopen/route.ts','utf8');
const test = fs.readFileSync('scripts/test-bank-reconciliation-permission-boundaries-step150.cjs','utf8');
const checks = [
 ['permission flags require literal boolean true', /row\[column\] === true/.test(policy)],
 ['unknown actions map to no permission column', /ACTION_COLUMNS\[action\] \|\| null/.test(policy)],
 ['Super Admin bypass is explicit', /roleCode === 'SUPER_ADMIN'/.test(policy)],
 ['all non-admin roles use explicit permission row', /return isPermissionAllowed\(row, action\)/.test(policy)],
 ['auth checks missing permission rows as forbidden', /!rows\.length/.test(auth)],
 ['auth normalizes module code before query', /normalizeModuleCode\(moduleCode\)/.test(auth)],
 ['bank reconciliation read requires view', /requirePermission\('bank-reconciliation', 'view'\)/.test(route)],
 ['bank reconciliation finalize requires edit', /requirePermission\('bank-reconciliation', 'edit'\)/.test(route)],
 ['bank reconciliation reopen requires edit', /requirePermission\('bank-reconciliation', 'edit'\)/.test(reopen)],
 ['boundary tests cover malformed values and all actions', /\['view','create','edit','approve','reverse'\]/.test(test) && /'true'/.test(test) && /\[column\]: 1/.test(test)],
 ['boundary tests include unknown actions and normalized module codes', /'delete'/.test(test) && /normalizeModuleCode/.test(test)],
];
let failed=0;
for (const [name, ok] of checks) { console.log(`${ok?'PASS':'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP150 source checks: ${checks.length-failed}/${checks.length} passed`);
if (failed) process.exit(1);
