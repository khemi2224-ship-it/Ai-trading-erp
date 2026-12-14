'use strict';
const fs = require('node:fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const authTest = fs.readFileSync('scripts/test-auth-session-security-step151.cjs', 'utf8');
const auth = fs.readFileSync('src/lib/auth.ts', 'utf8');
const login = fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
const checks = [
  ['STEP151 test command is registered', Boolean(pkg.scripts['test:auth-session-security:step151'])],
  ['STEP151 validator is registered', Boolean(pkg.scripts['validate:step151'])],
  ['consolidated validation includes STEP151', pkg.scripts['validate:consolidated'].includes('npm run validate:step151')],
  ['auth test covers session expiry and secure cookie', /12-hour expiry/.test(authTest) && /cookie is secure in production/.test(authTest)],
  ['auth test covers database role refresh and inactive user', /current database role is returned/.test(authTest) && /inactive account invalidates/.test(authTest)],
  ['auth test covers live permission lookup and logout', /permission lookup is performed from database/.test(authTest) && /logout clears/.test(authTest)],
  ['login rejects inactive users and bad passwords', /!user\.is_active/.test(login) && /verifyPassword/.test(login)],
  ['session rechecks active status', /!rows\[0\]\.is_active/.test(auth)],
  ['schema enforces unique user/module permission row', /UNIQUE \(user_id, module_code\)/.test(schema)],
  ['test explicitly disclaims live integration coverage', /not live PostgreSQL or browser-session integration tests/.test(authTest)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP151 source validation: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exit(1);
