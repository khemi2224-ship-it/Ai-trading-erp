'use strict';

const ACTION_COLUMNS = Object.freeze({
  view: 'can_view',
  create: 'can_create',
  edit: 'can_edit',
  approve: 'can_approve',
  reverse: 'can_reverse',
});

function permissionColumn(action) {
  return ACTION_COLUMNS[action] || null;
}

function isPermissionAllowed(row, action) {
  const column = permissionColumn(action);
  return Boolean(column && row && row[column] === true);
}

function normalizeModuleCode(moduleCode) {
  return String(moduleCode || '').trim().toLowerCase();
}

// Super Admin is the only role with an unconditional permission bypass.
// Every other role must have an explicit true flag on the user's module row.
function isRolePermissionAllowed(roleCode, row, action) {
  if (roleCode === 'SUPER_ADMIN') return true;
  return isPermissionAllowed(row, action);
}

module.exports = { ACTION_COLUMNS, permissionColumn, isPermissionAllowed, normalizeModuleCode, isRolePermissionAllowed };
