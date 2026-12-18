'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const auth = fs.readFileSync('src/lib/auth.ts', 'utf8');
const login = fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8');
const users = fs.readFileSync('src/app/api/users/route.ts', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
const migration = fs.readFileSync('migrations/052_auth_session_hardening.sql', 'utf8');
let checks = 0;
function check(name, condition) { assert.equal(Boolean(condition), true, name); checks++; }

// STEP152: preflight prevents silently ambiguous case-insensitive identities.
check('migration detects usernames that collide after lowercase normalization', /GROUP BY lower\(username\)[\s\S]*HAVING count\(\*\) > 1/.test(migration));
check('migration stops with actionable duplicate-account error', /duplicate usernames differ only by letter case/.test(migration));
// STEP153: database enforces one canonical username identity.
check('schema defines case-insensitive unique username index', /CREATE UNIQUE INDEX users_username_lower_unique_idx ON users \(lower\(username\)\)/.test(schema));
check('migration creates the same unique index idempotently', /CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_unique_idx\s+ON users \(lower\(username\)\)/.test(migration));
// STEP154: login canonicalizes username consistently with employee creation.
check('login trims and lowercases username before lookup', /String\(body\.username \?\? ''\)\.trim\(\)\.toLowerCase\(\)/.test(login));
check('employee creation already stores normalized lowercase usernames', /String\(b\.username\|\|''\)\.trim\(\)\.toLowerCase\(\)/.test(users));
// STEP155: database stores monotonically increasing session version.
check('schema defines positive session version default', /session_version INTEGER NOT NULL DEFAULT 1 CHECK \(session_version >= 1\)/.test(schema));
check('migration adds session version safely to existing users', /ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 1/.test(migration));
// STEP156: newly issued token carries current session version.
check('session payload includes session version', /sessionVersion: user\.sessionVersion/.test(auth));
check('login selects current session version', /u\.session_version,r\.code AS role_code/.test(login));
check('login passes database session version into cookie creation', /sessionVersion:user\.session_version/.test(login));
// STEP157: old sessions are invalidated by version mismatch.
check('session lookup reloads database session version', /u\.is_active, u\.session_version/.test(auth));
check('session lookup rejects version mismatch', /rows\[0\]\.session_version !== payload\.sessionVersion/.test(auth));
// STEP158: password reset increments version and revokes old sessions.
check('employee password change increments session version', /password_hash=COALESCE\(\$3,password_hash\)[\s\S]*session_version=session_version \+ CASE[\s\S]*\$3::text IS NOT NULL THEN 1/.test(users));
// STEP159: tokens are bound to this application and audience.
check('token issuance sets fixed issuer and audience', /setIssuer\('ai-trading-erp'\)[\s\S]*setAudience\('ai-trading-erp-users'\)/.test(auth));
check('token verification enforces issuer and audience', /issuer: 'ai-trading-erp'[\s\S]*audience: 'ai-trading-erp-users'/.test(auth));
check('token verification restricts accepted algorithm to HS256', /algorithms: \['HS256'\]/.test(auth));
// STEP160: malformed or incomplete token claims fail closed before SQL.
check('session rejects malformed user UUID claim', /typeof payload\.userId !== 'string'[\s\S]*test\(payload\.userId\)/.test(auth));
check('session rejects missing or invalid session version claim', /!Number\.isInteger\(payload\.sessionVersion\)[\s\S]*payload\.sessionVersion as number\) < 1/.test(auth));
// STEP161: migration is repeat-safe and has a positive constraint.
check('migration adds named positive session version constraint', /users_session_version_positive_check[\s\S]*CHECK \(session_version >= 1\)/.test(migration));
check('migration guards constraint creation for repeat runs', /IF NOT EXISTS \([\s\S]*pg_constraint[\s\S]*users_session_version_positive_check/.test(migration));

console.log(`STEP152-161 auth hardening: ${checks}/${checks} assertions passed.`);
console.log('NOTE: source and migration contract tests only; live PostgreSQL execution was not available in this build environment.');
