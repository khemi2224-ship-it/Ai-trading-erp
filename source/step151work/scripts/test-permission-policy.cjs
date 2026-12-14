const assert = require('node:assert/strict');
const { ACTION_COLUMNS, permissionColumn, isPermissionAllowed, normalizeModuleCode } = require('../src/lib/permission-policy.cjs');

const expected = { view: 'can_view', create: 'can_create', edit: 'can_edit', approve: 'can_approve', reverse: 'can_reverse' };
assert.deepEqual(ACTION_COLUMNS, expected);
for (const [action, column] of Object.entries(expected)) {
  assert.equal(permissionColumn(action), column, `${action} maps to its database column`);
  assert.equal(isPermissionAllowed({ [column]: true }, action), true, `${action} grants true`);
  assert.equal(isPermissionAllowed({ [column]: false }, action), false, `${action} denies false`);
  assert.equal(isPermissionAllowed({}, action), false, `${action} denies missing flag`);
  assert.equal(isPermissionAllowed(null, action), false, `${action} denies missing row`);
}
assert.equal(permissionColumn('delete'), null);
assert.equal(isPermissionAllowed({ can_view: 1 }, 'view'), false, 'truthy non-boolean values do not grant access');
assert.equal(normalizeModuleCode('  SALES-Invoice  '), 'sales-invoice');
assert.equal(normalizeModuleCode(''), '');
console.log('PASS: 24 permission-policy assertions across all five actions, invalid actions, and module normalization.');
