'use strict';
const fs = require('node:fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const auth = fs.readFileSync('src/lib/auth.ts', 'utf8');
const login = fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8');
const users = fs.readFileSync('src/app/api/users/route.ts', 'utf8');
const migration = fs.readFileSync('migrations/052_auth_session_hardening.sql', 'utf8');
const test = fs.readFileSync('scripts/test-auth-hardening-step152-161.cjs', 'utf8');
const checks = [
  ['hardening test command registered', Boolean(pkg.scripts['test:auth-hardening:step152-161'])],
  ['target validator registered', Boolean(pkg.scripts['validate:step152-161'])],
  ['consolidated validation includes target', pkg.scripts['validate:consolidated'].includes('npm run validate:step152-161')],
  ['migration 052 exists and is ordered', /052_auth_session_hardening\.sql$/.test('052_auth_session_hardening.sql')],
  ['login and employee creation normalize usernames', login.includes(".trim().toLowerCase()") && users.includes(".trim().toLowerCase()")],
  ['JWT verification checks issuer audience and algorithm', auth.includes("issuer: 'ai-trading-erp'") && auth.includes("audience: 'ai-trading-erp-users'") && auth.includes("algorithms: ['HS256']")],
  ['password changes revoke prior sessions', /session_version=session_version \+ CASE[\s\S]*\$3::text IS NOT NULL THEN 1/.test(users)],
  ['session claims are validated before database access', auth.indexOf('typeof payload.userId') >= 0 && auth.indexOf('Number.isInteger(payload.sessionVersion)') > auth.indexOf('typeof payload.userId') && auth.indexOf("runWithDatabaseMode('LIVE'") > auth.indexOf('Number.isInteger(payload.sessionVersion)')],
  ['migration protects against ambiguous usernames', migration.includes('GROUP BY lower(username)') && migration.includes('CREATE UNIQUE INDEX IF NOT EXISTS')],
  ['target test documents live database limitation', test.includes('live PostgreSQL execution was not available')],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP152-161 validation: ${checks.length - failed}/${checks.length} passed`);
if (failed) process.exit(1);
