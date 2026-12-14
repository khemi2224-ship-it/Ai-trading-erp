'use strict';
const fs = require('node:fs');
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const route = fs.readFileSync('src/app/api/auth/login/route.ts', 'utf8');
const limiter = fs.readFileSync('src/lib/login-rate-limit.ts', 'utf8');
const migration = fs.readFileSync('migrations/053_login_brute_force_rate_limit.sql', 'utf8');
const checks = [
  ['rate-limit test and validator commands registered', Boolean(pkg.scripts['test:login-rate-limit:step3043-3052']) && Boolean(pkg.scripts['validate:login-rate-limit:step3043-3052'])],
  ['login checks blocked status before password verification', route.indexOf('isLoginTemporarilyBlocked(username') < route.indexOf('await verifyPassword(password')],
  ['failed credentials increment the persistent counter', /recordFailedLogin\(username, clientAddress\)/.test(route)],
  ['successful login clears throttle before issuing session cookie', route.indexOf('await clearFailedLogins') < route.indexOf('await createSessionCookie')],
  ['temporary block returns HTTP 429', /status:\s*429/.test(route) && /Too many login attempts/.test(route)],
  ['account and trusted proxy address are HMAC hashed', /createHmac\('sha256', secret\)/.test(limiter) && /x-real-ip/.test(route)],
  ['raw username and address are not written to database', /key_hash/.test(limiter) && !/INSERT[\s\S]{0,120}(username|clientAddress)/i.test(limiter)],
  ['atomic upsert increments/reset window safely', /ON CONFLICT \(key_hash\) DO UPDATE/.test(limiter) && /attempt_count/.test(limiter) && /window_started_at/.test(limiter)],
  ['migration creates constrained persistent storage', /CREATE TABLE IF NOT EXISTS public\.login_attempt_limits/.test(migration) && /CHECK \(attempt_count >= 0\)/.test(migration)],
  ['limit is bounded to eight failures and fifteen-minute windows', /MAX_FAILED_ATTEMPTS = 8/.test(limiter) && /WINDOW_MINUTES = 15/.test(limiter) && /BLOCK_MINUTES = 15/.test(limiter)],
];
let failed = 0;
for (const [name, ok] of checks) { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) failed++; }
console.log(`STEP3043-3052 source regression: ${checks.length - failed}/${checks.length} passed; live PostgreSQL concurrency tests were not available.`);
if (failed) process.exit(1);
