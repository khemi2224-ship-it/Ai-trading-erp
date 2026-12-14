# AI TRADING ERP — STEP3043–3052 Login Brute-Force Protection

Date: 13 December 2026

## Changes
- Added PostgreSQL migration `053_login_brute_force_rate_limit.sql`.
- Added database-backed login limiter with an atomic counter update.
- Policy: eight failed attempts within a 15-minute window trigger a 15-minute temporary block.
- Stores only HMAC-SHA256 identifiers, not raw usernames or client addresses.
- Uses the `x-real-ip` header supplied by the trusted deployment proxy; it deliberately does not trust the client-controlled left-most `X-Forwarded-For` value. Configure the production ingress to overwrite `x-real-ip`.
- Login endpoint checks the block before password verification, records failed credentials, clears the matching counter after successful session creation, and responds with HTTP 429 during a block.

## Tests and results
- `node scripts/test-login-rate-limit-step3043-3052.cjs`: **10/10 PASS** (offline source regression).
- `npm run db:migrate -- --check-only`: **PASS**, 24 migration files preflighted; this does not connect to or change a database.
- `npm run validate:consolidated`: **PASS**, exit 0; STEP972–1971 reports 1,015/1,015 static checks and 8/8 historical regression checks, plus the new 10/10 login-throttling source regression.
- `npm run audit:release-gates:step3033-3042`: **6/10 PASS; 4 blockers remain**.

## Not tested / limitations
No PostgreSQL server/client or installed Next.js/TypeScript toolchain was available. Therefore the migration was not applied, database concurrency and timed expiry were not exercised, TypeScript compilation and production build were not run, and browser login acceptance was not performed. Validate this change on an isolated staging database before production.

No live database or business records were accessed or modified. The ERP remains NOT APPROVED FOR LIVE BUSINESS USE.
