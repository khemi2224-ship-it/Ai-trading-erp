'use strict';
const assert = require('node:assert/strict');
const { permissionColumn, isPermissionAllowed, normalizeModuleCode, isRolePermissionAllowed } = require('../src/lib/permission-policy.cjs');
const actions = ['view','create','edit','approve','reverse'];
const roles = ['ACCOUNTANT','CASHIER','SALESMAN','STORE_KEEPER','ORDER_BOOKER','PURCHASE_MANAGER','UNKNOWN_ROLE'];
let checks = 0;
for (const action of actions) {
  const column = permissionColumn(action);
  assert.ok(column, `known action ${action} maps to a column`); checks++;
  assert.equal(isPermissionAllowed({[column]: true}, action), true); checks++;
  assert.equal(isPermissionAllowed({[column]: false}, action), false); checks++;
  assert.equal(isPermissionAllowed({[column]: 'true'}, action), false); checks++;
  assert.equal(isPermissionAllowed({[column]: 1}, action), false); checks++;
  assert.equal(isPermissionAllowed({}, action), false); checks++;
  assert.equal(isPermissionAllowed(null, action), false); checks++;
  assert.equal(isRolePermissionAllowed('SUPER_ADMIN', null, action), true); checks++;
  for (const role of roles) {
    assert.equal(isRolePermissionAllowed(role, {[column]: false}, action), false, `${role}/${action} must deny false flag`); checks++;
  }
}
assert.equal(permissionColumn('delete'), null); checks++;
assert.equal(isPermissionAllowed({can_view:true}, 'delete'), false); checks++;
assert.equal(isRolePermissionAllowed('ACCOUNTANT', {can_view:1}, 'view'), false); checks++;
assert.equal(normalizeModuleCode('  BANK-RECONCILIATION  '), 'bank-reconciliation'); checks++;
assert.equal(normalizeModuleCode(null), ''); checks++;
console.log(`STEP150 permission-boundary tests: ${checks}/${checks} assertions passed.`);
