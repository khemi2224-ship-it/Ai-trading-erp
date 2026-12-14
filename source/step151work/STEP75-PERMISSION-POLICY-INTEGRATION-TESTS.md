# STEP 75 — Permission Policy Tests & PostgreSQL Integration Harness

## Implemented
- Extracted the five action-to-column mappings and permission decision logic into a shared policy module used by the runtime authorization guard.
- Added deterministic unit tests covering allow, deny, missing permission rows, invalid actions, strict boolean handling, and module-code normalization.
- Added an opt-in PostgreSQL integration smoke test. It creates isolated temporary tables inside a transaction, checks all five permission flags, verifies that a missing module row returns no grant, and verifies the unique `(user_id, module_code)` constraint. It rolls back and does not write to permanent ERP tables.
- Updated the previous static audit to validate the shared permission policy module.

## Checks actually run
- PASS: `node scripts/test-permission-policy.cjs` — 24 assertions.
- PASS: `node scripts/validate-step74.cjs` — 63 API handlers and the previously documented source-level authorization invariants.
- NOT RUN: PostgreSQL integration test; no `DATABASE_URL` / connected PostgreSQL test database was supplied in this environment.
- NOT RUN: dependency installation, TypeScript/Next.js production build, and browser tests.

## Run PostgreSQL test on a test database
Set `DATABASE_URL` to a dedicated test database, then run `npm run test:permission-db`. The script uses temporary tables and rolls back its transaction.

## Scope note
This step adds policy-level executable tests and a safe database test harness. It does not claim live ERP database, employee-login, or end-to-end browser validation.
