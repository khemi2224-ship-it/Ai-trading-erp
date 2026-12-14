'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const schema = fs.readFileSync(path.join(root, 'schema.sql'), 'utf8');
const dbTest = fs.readFileSync(path.join(root, 'scripts/test-permission-db.cjs'), 'utf8');
const auth = fs.readFileSync(path.join(root, 'src/lib/auth.ts'), 'utf8');
const requiredRoles = ['SUPER_ADMIN','ACCOUNTANT','ORDER_BOOKER','SALESMAN','STORE_KEEPER','PURCHASE_MANAGER','CASHIER'];
for (const role of requiredRoles) assert(schema.includes(`'${role}'`), `schema missing role ${role}`);
for (const table of ['roles','users','user_permissions']) assert(dbTest.includes(`CREATE TEMP TABLE ${table}`), `DB test missing isolated ${table} table`);
for (const flag of ['can_view','can_create','can_edit','can_approve','can_reverse']) {
  assert(schema.includes(flag), `schema missing permission flag ${flag}`);
  assert(dbTest.includes(flag), `integration test missing permission flag ${flag}`);
}
assert(schema.includes('UNIQUE (user_id, module_code)'), 'schema must enforce one permission row per employee/module');
assert(schema.includes('is_active BOOLEAN NOT NULL DEFAULT TRUE'), 'schema must persist active status');
assert(auth.includes('if (!rows.length || !rows[0].is_active) return null;'), 'inactive account must not get a session');
assert(dbTest.includes("r.code = 'SUPER_ADMIN' OR (u.is_active AND COALESCE"), 'DB harness must verify Super Admin bypass and active employee grants');
assert(dbTest.includes("'unassigned-module'"), 'DB harness must verify missing grants deny');
assert(dbTest.includes('await client.query(\'ROLLBACK\')'), 'DB harness must roll back its test transaction');
console.log('STEP76 PASS: 7 role codes, employee active-state schema, five permission columns, unique grants, and isolated PostgreSQL scenarios verified statically.');
console.log('LIMIT: this validator does not connect to PostgreSQL or execute employee accounts.');
