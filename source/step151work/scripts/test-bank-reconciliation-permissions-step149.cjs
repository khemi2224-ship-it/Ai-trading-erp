'use strict';
const assert = require('node:assert/strict');
const { isRolePermissionAllowed } = require('../src/lib/permission-policy.cjs');
const moduleCode = 'bank-reconciliation';
const actions = ['view','create','edit','approve','reverse'];
const roles = ['SUPER_ADMIN','ACCOUNTANT','CASHIER','SALESMAN','STORE_KEEPER','ORDER_BOOKER','PURCHASE_MANAGER'];
const noAccess = {can_view:false,can_create:false,can_edit:false,can_approve:false,can_reverse:false};
let checks = 0;
for (const role of roles) {
  for (const action of actions) {
    const allowed = isRolePermissionAllowed(role, noAccess, action);
    assert.equal(allowed, role === 'SUPER_ADMIN', `${role} with no explicit ${action} permission`);
    checks++;
  }
}
const viewOnly = {...noAccess,can_view:true};
assert.equal(isRolePermissionAllowed('ACCOUNTANT',viewOnly,'view'),true); checks++;
assert.equal(isRolePermissionAllowed('ACCOUNTANT',viewOnly,'edit'),false); checks++;
const editOnly = {...noAccess,can_edit:true};
assert.equal(isRolePermissionAllowed('CASHIER',editOnly,'edit'),true); checks++;
assert.equal(isRolePermissionAllowed('CASHIER',editOnly,'view'),false); checks++;
const full = {can_view:true,can_create:true,can_edit:true,can_approve:true,can_reverse:true};
for (const action of actions) { assert.equal(isRolePermissionAllowed('ACCOUNTANT',full,action),true); checks++; }
assert.equal(isRolePermissionAllowed('UNKNOWN_ROLE',null,'view'),false); checks++;
console.log(`STEP149 permission matrix: ${checks}/${checks} assertions passed (${roles.length} role codes, ${actions.length} actions, independent view/edit and deny-by-default checks).`);
