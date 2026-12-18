'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const auth = fs.readFileSync('src/lib/auth.ts', 'utf8');
const login = fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8');
const logout = fs.readFileSync('src/app/api/auth/logout/route.ts', 'utf8');
const schema = fs.readFileSync('schema.sql', 'utf8');
let checks = 0;
function check(name, condition) { assert.equal(Boolean(condition), true, name); checks++; }
function count(name, condition) { check(name, condition); }

// Session integrity and expiry contract.
count('session uses a dedicated cookie name', /COOKIE_NAME\s*=\s*'ai_trading_session'/.test(auth));
count('session JWT is signed with HS256', /setProtectedHeader\(\{\s*alg:\s*'HS256',\s*typ:\s*'JWT'\s*\}\)/.test(auth));
count('session secret is mandatory', /if \(!secret \|\| secret\.length < 32\)/.test(auth));
count('JWT has a 12-hour expiry', /setExpirationTime\('12h'\)/.test(auth));
count('cookie max-age matches 12 hours', /maxAge:\s*60\s*\*\s*60\s*\*\s*12/.test(auth));
count('cookie is HTTP-only', /httpOnly:\s*true/.test(auth));
count('cookie uses same-site lax', /sameSite:\s*'lax'/.test(auth));
count('cookie is secure in production', /secure:\s*process\.env\.NODE_ENV\s*===\s*'production'/.test(auth));
count('cookie path is root', /path:\s*'\/'/.test(auth));
count('JWT verification is performed before session lookup', /jwtVerify\(token,\s*getSecretKey\(\),\s*\{/.test(auth));
count('invalid or expired JWT is rejected', /catch\s*\{\s*return null;\s*\}/s.test(auth));
count('missing cookie is rejected', /if \(!token\) return null/.test(auth));

// Database remains authoritative for account status and current role.
count('session user is reloaded from database', /FROM users u JOIN roles r ON r\.id = u\.role_id WHERE u\.id = \$1/.test(auth));
count('current database role is returned, not trusted from JWT', /roleCode:\s*rows\[0\]\.role_code/.test(auth));
count('inactive account invalidates existing session', /!rows\.length \|\| !rows\[0\]\.is_active/.test(auth));
count('current discount permission is database sourced', /canGiveDiscount:\s*rows\[0\]\.can_give_discount/.test(auth));
count('permission lookup is performed from database per call', /SELECT \* FROM user_permissions WHERE user_id = \$1/.test(auth));
count('permission query is scoped to user and module', /WHERE user_id = \$1 AND module_code = \$2/.test(auth));
count('permission denial returns forbidden error', /AuthError\(`FORBIDDEN: Missing/.test(auth));
count('logout clears the session cookie', /clearSessionCookie\(\)/.test(logout) && /cookieStore\.delete\(COOKIE_NAME\)/.test(auth));

// Login input and account checks.
count('login trims username', /String\(body\.username \?\? ''\)\.trim\(\)\.toLowerCase\(\)/.test(login));
count('login rejects empty credentials', /if \(!username \|\| !password/.test(login));
count('login bounds username and password lengths', /username\.length > 80 \|\| password\.length > 200/.test(login));
count('login compares username case-insensitively', /lower\(u\.username\)=lower\(\$1\)/.test(login));
count('login rejects inactive accounts', /!user\.is_active/.test(login));
count('login verifies password hash', /verifyPassword\(password, user\.password_hash\)/.test(login));
count('login uses generic invalid-credentials response', /Invalid username or password\./.test(login));

// Database constraints supporting permission integrity.
count('user permission requires a valid user', /user_id UUID NOT NULL REFERENCES users\(id\) ON DELETE CASCADE/.test(schema));
count('user permission module is required', /module_code VARCHAR\(60\) NOT NULL/.test(schema));
count('permission flags are non-null booleans with deny defaults', /can_view BOOLEAN NOT NULL DEFAULT FALSE/.test(schema) && /can_create BOOLEAN NOT NULL DEFAULT FALSE/.test(schema) && /can_edit BOOLEAN NOT NULL DEFAULT FALSE/.test(schema) && /can_approve BOOLEAN NOT NULL DEFAULT FALSE/.test(schema) && /can_reverse BOOLEAN NOT NULL DEFAULT FALSE/.test(schema));
count('one permission row per user and module is enforced', /UNIQUE \(user_id, module_code\)/.test(schema));
count('user username is unique', /username VARCHAR\(80\) UNIQUE NOT NULL/.test(schema));
count('user active state defaults safely to true', /is_active BOOLEAN NOT NULL DEFAULT TRUE/.test(schema));

console.log(`STEP151 auth/session security contract: ${checks}/${checks} assertions passed.`);
console.log('NOTE: These are source/schema contract tests, not live PostgreSQL or browser-session integration tests.');
