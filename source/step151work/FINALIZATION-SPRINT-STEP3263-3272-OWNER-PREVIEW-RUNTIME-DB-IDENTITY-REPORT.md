# AI TRADING ERP — STEP3263–3272 Runtime PostgreSQL Identity Isolation

## Scope
Strengthen Owner Preview TEST isolation by verifying the actual PostgreSQL server/database identity at runtime, not only comparing connection URL strings.

## Changes
- Added `assertTestDatabaseServerIsolated()` in `source/step151work/src/lib/db.ts`.
- Before a TEST request enters its request-scoped database context, the app obtains read-only identity metadata from both LIVE and TEST PostgreSQL pools.
- The comparison uses `current_database()`, `inet_server_addr()` and `inet_server_port()`; a matching server/database identity fails closed.
- Both clients are released in `finally`, including partial-connect/query failures.
- Failed identity checks clear the cached promise so a later retry can run.
- Added `test:owner-preview-server-identity:step3263-3272` and `validate:step3263-3272`, and included the validator in `validate:consolidated`.

## Execution evidence
- STEP3263–3272 runtime identity source assertions: 8/8 PASS.
- STEP3253–3262 route-boundary assertions: 4/4 PASS.
- STEP3243–3252 Owner Preview TEST-default assertions: 10/10 PASS.
- STEP3213–3222 database preflight assertions: 11/11 PASS.
- `package.json` JSON parse: PASS.

## Limitations
These are source-level and static regression checks. No PostgreSQL server was available in this execution environment, so real connection identity comparison has not been exercised against two live database instances. The Next.js production build, migrations, app login, and browser workflows remain unverified. Do not describe Phase 1 as complete or production-ready.
