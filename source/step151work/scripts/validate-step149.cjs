'use strict';
const fs=require('fs');
const auth=fs.readFileSync('src/lib/auth.ts','utf8');
const policy=fs.readFileSync('src/lib/permission-policy.cjs','utf8');
const users=fs.readFileSync('src/app/api/users/route.ts','utf8');
const getRoute=fs.readFileSync('src/app/api/bank-reconciliation/route.ts','utf8');
const reopen=fs.readFileSync('src/app/api/bank-reconciliation/[id]/reopen/route.ts','utf8');
const tests=fs.readFileSync('scripts/test-bank-reconciliation-permissions-step149.cjs','utf8');
const checks=[
 ['Super Admin bypass is explicit and isolated in shared policy',/function isRolePermissionAllowed\(roleCode, row, action\)/.test(policy)&&/roleCode === 'SUPER_ADMIN'/.test(policy)],
 ['non-admin roles require an explicit true permission flag',/return isPermissionAllowed\(row, action\)/.test(policy)],
 ['authentication uses role-aware permission evaluation',/isRolePermissionAllowed\(user\.roleCode/.test(auth)],
 ['user permission editor includes bank reconciliation module',/\'bank-reconciliation\'/.test(users)],
 ['read endpoint requires view permission',/requirePermission\('bank-reconciliation', 'view'\)/.test(getRoute)],
 ['finalize endpoint requires edit permission',/requirePermission\('bank-reconciliation', 'edit'\)/.test(getRoute)],
 ['reopen endpoint independently requires edit permission',/requirePermission\('bank-reconciliation', 'edit'\)/.test(reopen)],
 ['test matrix covers seven built-in role codes and all five actions',/SUPER_ADMIN.*ACCOUNTANT.*CASHIER.*SALESMAN.*STORE_KEEPER.*ORDER_BOOKER.*PURCHASE_MANAGER/.test(tests)&&/\['view','create','edit','approve','reverse'\]/.test(tests)],
 ['view-only and edit-only permissions are tested independently',/viewOnly/.test(tests)&&/editOnly/.test(tests)],
 ['deny-by-default for unknown role and absent row is tested',/UNKNOWN_ROLE/.test(tests)&&/null,'view'/.test(tests)],
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP149 source checks: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
