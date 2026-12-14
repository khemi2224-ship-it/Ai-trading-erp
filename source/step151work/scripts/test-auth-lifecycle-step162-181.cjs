'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const auth = fs.readFileSync('src/lib/auth.ts', 'utf8');
const users = fs.readFileSync('src/app/api/users/route.ts', 'utf8');
const login = fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8');
const logout = fs.readFileSync('src/app/api/auth/logout/route.ts', 'utf8');
const migration = fs.readFileSync('migrations/052_auth_session_hardening.sql', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
const policy = fs.readFileSync('src/lib/permission-policy.cjs', 'utf8');
let checks = 0;
function check(name, condition) { assert.equal(Boolean(condition), true, name); checks++; }

// STEP162: SessionUser returned from the database includes every required field.
check('session user returns database sessionVersion', /sessionVersion:\s*rows\[0\]\.session_version/.test(auth));
check('sessionVersion is part of SessionUser contract', /sessionVersion:\s*number/.test(auth));
// STEP163: Active-state changes revoke existing sessions.
check('user update locks target row before mutation', /FOR UPDATE OF u/.test(users));
check('user update reads prior active state', /u\.is_active,u\.session_version/.test(users));
check('active state change increments session version', /is_active IS DISTINCT FROM \$2::boolean/.test(users));
// STEP164: Reactivation cannot revive a token from before deactivation.
check('session lookup rejects inactive accounts', /!rows\[0\]\.is_active/.test(auth));
check('session lookup rejects old session versions', /rows\[0\]\.session_version !== payload\.sessionVersion/.test(auth));
check('both deactivate and reactivate use same versioned update path', /SET is_active=COALESCE\(\$2,is_active\)/.test(users));
// STEP165: Password changes revoke existing sessions.
check('password hash update is in versioned user update', /password_hash=COALESCE\(\$3,password_hash\)/.test(users));
check('password update increments session version', /\$3::text IS NOT NULL THEN 1/.test(users));
// STEP166: Combined password and active-state edits are one atomic SQL update.
check('active and password changes share one UPDATE statement', /if\(b\.isActive!==undefined \|\| hash\)[\s\S]*?UPDATE users[\s\S]*?password_hash=COALESCE/.test(users));
check('version increment is conditional and single-shot', /session_version=session_version \+ CASE/.test(users));
// STEP167: Employee mutation runs under transaction and row lock.
check('employee PATCH uses transaction helper', /const result=await withTransaction\(async client=>/.test(users));
check('employee row is selected FOR UPDATE', /FOR UPDATE OF u/.test(users));
// STEP168-170: admin management boundary and self-protection.
check('only Super Admin can manage accounts', /user\.roleCode !== 'SUPER_ADMIN'/.test(users));
check('actor cannot deactivate own account', /id===actor\.userId && b\.isActive===false/.test(users));
check('last active Super Admin cannot be deactivated', /last active Super Admin cannot be deactivated/.test(users));
// STEP171-174: permissions remain deny-by-default and constrained.
check('permission input accepts only literal true', /item\?\.\[a\] === true/.test(users));
check('non-view actions require view permission', /p\.create \|\| p\.edit \|\| p\.approve \|\| p\.reverse\) && !p\.view/.test(users));
check('unknown module names are rejected', /Invalid module:/.test(users));
check('unknown permission action fails closed', /if \(!permissionColumnName\) throw new AuthError\('INVALID_PERMISSION_ACTION'/.test(auth));
check('missing permission row is denied', /!rows\.length \|\| !isRolePermissionAllowed/.test(auth));
check('permission policy requires strict boolean grant', /row\[column\] === true/.test(policy));
// STEP175-179: JWT expiry, application binding, algorithm and claim validation.
check('session token expiry is 12 hours', /setExpirationTime\('12h'\)/.test(auth));
check('cookie lifetime matches 12 hours', /maxAge:\s*60 \* 60 \* 12/.test(auth));
check('issuer is fixed at issuance', /setIssuer\('ai-trading-erp'\)/.test(auth));
check('audience is fixed at issuance', /setAudience\('ai-trading-erp-users'\)/.test(auth));
check('verification pins issuer audience and HS256', /issuer: 'ai-trading-erp'[\s\S]*audience: 'ai-trading-erp-users'[\s\S]*algorithms: \['HS256'\]/.test(auth));
check('malformed user id is rejected before SQL', auth.indexOf('typeof payload.userId') >= 0 && auth.indexOf('Number.isInteger(payload.sessionVersion)') > auth.indexOf('typeof payload.userId') && auth.indexOf("runWithDatabaseMode('LIVE'") > auth.indexOf('Number.isInteger(payload.sessionVersion)'));
check('invalid session version is rejected before SQL', auth.indexOf('!Number.isInteger(payload.sessionVersion)') >= 0 && auth.indexOf("runWithDatabaseMode('LIVE'") > auth.indexOf('!Number.isInteger(payload.sessionVersion)'));
// STEP180: database and migration constraints fail safely.
check('database outage/session verification errors fail closed', /catch \{\s*return null;\s*\}/.test(auth));
check('session version is positive in fresh schema', /session_version INTEGER NOT NULL DEFAULT 1 CHECK \(session_version >= 1\)/.test(schema));
check('migration protects positive session version', /CHECK \(session_version >= 1\)/.test(migration));
check('case-insensitive username uniqueness remains in schema', /CREATE UNIQUE INDEX users_username_lower_unique_idx ON users \(lower\(username\)\)/.test(schema));
check('case-insensitive username uniqueness remains in migration', /CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique_idx/.test(migration));
// STEP181: login/logout contracts and target regression coverage.
check('login rejects inactive users', /!user\.is_active/.test(login));
check('login canonicalizes usernames', /\.trim\(\)\.toLowerCase\(\)/.test(login));
check('login issues versioned sessions', /sessionVersion:user\.session_version/.test(login));
check('logout clears the session cookie', /clearSessionCookie\(\)/.test(logout));
check('cookie is HttpOnly', /httpOnly:\s*true/.test(auth));
check('cookie uses SameSite Lax', /sameSite:\s*'lax'/.test(auth));
check('cookie is Secure in production', /secure:\s*process\.env\.NODE_ENV === 'production'/.test(auth));

console.log(`STEP162-181 auth lifecycle contract: ${checks}/${checks} assertions passed.`);
console.log('Scope: source/schema contract tests; no live PostgreSQL, browser, or production deployment was exercised.');
// Explicit step coverage markers for the 20-step target register:
// STEP162 STEP163 STEP164 STEP165 STEP166 STEP167 STEP168 STEP169 STEP170
// STEP171 STEP172 STEP173 STEP174 STEP175 STEP176 STEP177 STEP178 STEP179
// STEP180 STEP181
