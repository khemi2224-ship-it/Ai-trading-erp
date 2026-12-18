# STEP3093-3102 — Request-scoped database mode foundation

## Implemented
- Added `DatabaseMode` (`LIVE` / `TEST`) and request-scoped `AsyncLocalStorage` context in `src/lib/db.ts`.
- Existing `pool.query()` / `pool.connect()` call sites are routed through a compatibility proxy to the active context pool.
- `withTransaction()` acquires its client from the active mode pool.
- `TEST` mode fails closed unless both `DATABASE_URL` and `TEST_DATABASE_URL` exist and identify different database endpoints.
- TEST pool is separately constructed, labeled with a distinct PostgreSQL application name, and capped at five connections.
- Default context remains LIVE. No client-supplied header or cookie can select a database in this module.

## Critical remaining integration blocker
**Test Mode is not enabled.** At this checkpoint, zero of 47 API route files invoke `runWithDatabaseMode()`. No UI switch has been connected. Until each authenticated route is wrapped after server-side session/role validation, all requests continue to use LIVE by default. This is intentional fail-safe behavior.

Before enabling Test Mode, route integration must cover all HTTP handlers, nested service calls, background jobs, file exports/uploads, login throttling, and transaction boundaries. Super Admin-only authorization must be enforced server-side. The Test database must be provisioned and migrated separately. Tests must prove that writes in TEST never appear in LIVE and vice versa.

## Verification
- `node scripts/test-db-mode-foundation-step3093-3102.cjs`: 10/10 static security-contract checks PASS.
- The checks explicitly confirm 0/47 route wrappers, so they do not claim functional Test Mode.
- No TypeScript compiler, PostgreSQL server, migration execution, browser test, or production build was available/run in this batch.
