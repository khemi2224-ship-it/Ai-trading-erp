const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const apiRoot = path.join(root, 'src/app/api');
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name === 'route.ts') files.push(full);
  }
}
walk(apiRoot);
function handlerBody(source, method) {
  const re = new RegExp(`export\\s+async\\s+function\\s+${method}\\s*\\([^)]*\\)\\s*\\{`, 'm');
  const match = re.exec(source);
  if (!match) return null;
  let i = match.index + match[0].length, depth = 1;
  for (; i < source.length && depth; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}') depth--;
  }
  return source.slice(match.index, i);
}
let checkedHandlers = 0;
const exceptions = new Set([
  'auth/login/route.ts', 'auth/logout/route.ts', // dedicated authentication lifecycle
  'users/route.ts', // every method calls the Super Admin-only guard
]);
for (const file of files) {
  const rel = path.relative(apiRoot, file).replace(/\\/g, '/');
  const source = fs.readFileSync(file, 'utf8');
  const methods = [...source.matchAll(/export\s+async\s+function\s+(GET|POST|PUT|PATCH|DELETE)\s*\(/g)].map(m => m[1]);
  for (const method of methods) {
    const body = handlerBody(source, method);
    assert(body, `${rel}: could not isolate ${method} handler`);
    if (exceptions.has(rel)) {
      if (rel === 'users/route.ts') assert(body.includes('requireSuperAdmin()'), `${rel} ${method}: Super Admin guard missing`);
      checkedHandlers++;
      continue;
    }
    if (rel === 'staff/route.ts') {
      const action = method === 'GET' ? 'view' : method === 'POST' ? 'create' : 'edit';
      assert(body.includes(`'${action}'`), `${rel} ${method}: expected ${action} permission`);
      assert(body.includes('kind.module'), `${rel} ${method}: dynamic staff module permission missing`);
    } else {
      const action = method === 'GET' ? 'view' : method === 'POST' ? (rel === 'bank-reconciliation/route.ts' ? 'edit' : 'create') : 'edit';
      assert(new RegExp(`requirePermission\\(\\s*['\"][a-z0-9-]+['\"]\\s*,\\s*['\"]${action}['\"]\\s*\\)`).test(body), `${rel} ${method}: ${action} permission guard missing`);
    }
    checkedHandlers++;
  }
}
const auth = read('src/lib/auth.ts');
const policy = require('../src/lib/permission-policy.cjs');
for (const action of ['view','create','edit','approve','reverse']) {
  assert.equal(policy.permissionColumn(action), `can_${action}`, `Permission action ${action} is not mapped to its database column`);
}
assert(auth.includes("if (!rows.length || !rows[0].is_active) return null;"), 'Inactive accounts must not receive sessions');
assert(auth.includes("if (user.roleCode === 'SUPER_ADMIN') return user;"), 'Super Admin bypass must be explicit');
assert(auth.includes('module_code = $2'), 'Permission SQL must bind the module key');
assert(auth.includes('user_id = $1'), 'Permission SQL must bind the user ID');
assert(auth.includes('throw new AuthError(`FORBIDDEN:'), 'Denied permissions must return an authorization error');
const schema = read('schema.sql');
assert(schema.includes('UNIQUE (user_id, module_code)'), 'Permission rows must be unique per user/module');
assert(schema.includes('REFERENCES users(id) ON DELETE CASCADE'), 'Permission rows must be removed with their user');
const users = read('src/app/api/users/route.ts');
assert(users.includes("role.rows[0].code==='SUPER_ADMIN'"), 'Creating an additional Super Admin must be blocked');
assert(users.includes("current.rows[0].code==='SUPER_ADMIN' && permissions"), 'Super Admin permission editing must be blocked');
console.log(`STEP74 PASS: ${checkedHandlers} API handlers checked for method-appropriate authorization.`);
console.log('STEP74 PASS: all five permission actions, inactive-account rejection, Super Admin bypass, bound SQL, and permission schema constraints verified.');
console.log('STEP74 PASS: user-management Super Admin protections verified.');
console.log('LIMIT: static source checks only; no database-backed role matrix or browser/API integration tests were run.');
