/*
 * STEP 76: isolated PostgreSQL role/employee permission integration harness.
 * Uses TEMP tables only and rolls back. No permanent ERP data is modified.
 * Run against a dedicated test database: npm run test:permission-db
 */
'use strict';
const assert = require('node:assert/strict');
const { Client } = require('pg');

const actions = Object.freeze({
  view: 'can_view', create: 'can_create', edit: 'can_edit',
  approve: 'can_approve', reverse: 'can_reverse',
});
const roles = [
  ['SUPER_ADMIN', 'Super Admin'], ['ACCOUNTANT', 'Accountant'],
  ['ORDER_BOOKER', 'Order Booker'], ['SALESMAN', 'Salesman'],
  ['STORE_KEEPER', 'Store Keeper'], ['PURCHASE_MANAGER', 'Purchase Manager'],
  ['CASHIER', 'Cashier'],
];

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required; use a dedicated test database.');
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : undefined,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`CREATE TEMP TABLE roles (
      id INT PRIMARY KEY, code VARCHAR(40) UNIQUE NOT NULL, name VARCHAR(80) NOT NULL
    ) ON COMMIT DROP`);
    await client.query(`CREATE TEMP TABLE users (
      id UUID PRIMARY KEY, username VARCHAR(80) UNIQUE NOT NULL,
      role_id INT NOT NULL REFERENCES roles(id), is_active BOOLEAN NOT NULL DEFAULT TRUE
    ) ON COMMIT DROP`);
    await client.query(`CREATE TEMP TABLE user_permissions (
      user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      module_code VARCHAR(60) NOT NULL,
      can_view BOOLEAN NOT NULL DEFAULT FALSE, can_create BOOLEAN NOT NULL DEFAULT FALSE,
      can_edit BOOLEAN NOT NULL DEFAULT FALSE, can_approve BOOLEAN NOT NULL DEFAULT FALSE,
      can_reverse BOOLEAN NOT NULL DEFAULT FALSE, UNIQUE(user_id,module_code)
    ) ON COMMIT DROP`);

    for (let i = 0; i < roles.length; i++) {
      await client.query('INSERT INTO roles(id,code,name) VALUES($1,$2,$3)', [i + 1, ...roles[i]]);
    }
    const ids = {
      admin: '10000000-0000-4000-8000-000000000001',
      accountant: '10000000-0000-4000-8000-000000000002',
      booker: '10000000-0000-4000-8000-000000000003',
      salesman: '10000000-0000-4000-8000-000000000004',
      store: '10000000-0000-4000-8000-000000000005',
      purchase: '10000000-0000-4000-8000-000000000006',
      cashier: '10000000-0000-4000-8000-000000000007',
      inactive: '10000000-0000-4000-8000-000000000008',
    };
    const users = [
      [ids.admin, 'admin_test', 1, true], [ids.accountant, 'accountant_test', 2, true],
      [ids.booker, 'booker_test', 3, true], [ids.salesman, 'salesman_test', 4, true],
      [ids.store, 'store_test', 5, true], [ids.purchase, 'purchase_test', 6, true],
      [ids.cashier, 'cashier_test', 7, true], [ids.inactive, 'inactive_test', 2, false],
    ];
    for (const user of users) await client.query(
      'INSERT INTO users(id,username,role_id,is_active) VALUES($1,$2,$3,$4)', user
    );

    // Distinct employee grants prove that role identity alone does not grant access.
    const grants = [
      [ids.accountant, 'ledger', true, false, true, true, false],
      [ids.booker, 'sales-order', true, true, true, false, false],
      [ids.salesman, 'sales-dispatch', true, false, true, false, false],
      [ids.store, 'inventory', true, true, true, false, true],
      [ids.purchase, 'purchase-invoice', true, true, true, true, false],
      [ids.cashier, 'cash-book', true, true, false, false, false],
      [ids.inactive, 'ledger', true, true, true, true, true],
    ];
    for (const grant of grants) await client.query(
      `INSERT INTO user_permissions(user_id,module_code,can_view,can_create,can_edit,can_approve,can_reverse)
       VALUES($1,$2,$3,$4,$5,$6,$7)`, grant
    );

    let assertions = 0;
    async function allowed(userId, module, action) {
      const column = actions[action];
      assert.ok(column, `known action: ${action}`);
      const result = await client.query(
        `SELECT (r.code = 'SUPER_ADMIN' OR (u.is_active AND COALESCE(p.${column}, FALSE))) AS allowed
         FROM users u JOIN roles r ON r.id = u.role_id
         LEFT JOIN user_permissions p ON p.user_id = u.id AND p.module_code = $2
         WHERE u.id = $1`, [userId, module]
      );
      return result.rows[0]?.allowed === true;
    }
    async function check(userId, module, action, expected, label) {
      assert.equal(await allowed(userId, module, action), expected, label);
      assertions++;
    }

    // Super Admin bypasses module rows, while inactive accounts never do.
    for (const action of Object.keys(actions)) await check(ids.admin, 'any-module', action, true, `Super Admin ${action} bypass`);
    for (const action of Object.keys(actions)) await check(ids.inactive, 'ledger', action, false, `inactive account ${action} denied`);

    // Verify each employee's intended module/action matrix.
    const matrix = [
      [ids.accountant, 'ledger', { view: true, create: false, edit: true, approve: true, reverse: false }],
      [ids.booker, 'sales-order', { view: true, create: true, edit: true, approve: false, reverse: false }],
      [ids.salesman, 'sales-dispatch', { view: true, create: false, edit: true, approve: false, reverse: false }],
      [ids.store, 'inventory', { view: true, create: true, edit: true, approve: false, reverse: true }],
      [ids.purchase, 'purchase-invoice', { view: true, create: true, edit: true, approve: true, reverse: false }],
      [ids.cashier, 'cash-book', { view: true, create: true, edit: false, approve: false, reverse: false }],
    ];
    for (const [userId, module, permissions] of matrix) {
      for (const [action, expected] of Object.entries(permissions))
        await check(userId, module, action, expected, `${module} ${action}`);
      await check(userId, 'unassigned-module', 'view', false, `${module} missing row denied`);
    }

    await assert.rejects(client.query(
      'INSERT INTO user_permissions(user_id,module_code) VALUES($1,$2)', [ids.accountant, 'ledger']
    ), /unique/i, 'duplicate user/module grant rejected');
    assertions++;
    await client.query('ROLLBACK');
    console.log(`PASS: ${assertions} PostgreSQL assertions across 7 roles, 8 employee states, all 5 actions, inactive denial, missing grants, and unique grants.`);
    console.log('PASS: all test tables were temporary and the transaction was rolled back.');
  } catch (error) {
    try { await client.query('ROLLBACK'); } catch {}
    throw error;
  } finally {
    await client.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
