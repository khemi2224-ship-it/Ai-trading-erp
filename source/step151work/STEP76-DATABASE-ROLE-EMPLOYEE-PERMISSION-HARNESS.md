# STEP 76 — Database Role & Employee Permission Harness

## Implemented
- Expanded the opt-in PostgreSQL test harness from a single permission-row smoke test to an isolated role/employee permission matrix.
- Creates temporary `roles`, `users`, and `user_permissions` tables matching the relevant ERP schema fields; no permanent ERP tables are changed.
- Covers all seven configured roles, five permission actions, Super Admin bypass, active/inactive employee behavior, module grants, missing-module denial, and the unique employee/module constraint.
- Uses a transaction and rolls it back after the test. The test requires an explicitly supplied `DATABASE_URL` and should be run only against a dedicated test database.
- Added `scripts/validate-step76.cjs` and `npm run validate:step76` for source/schema consistency checks.

## Checks actually run in this environment
- PASS: `node scripts/test-permission-policy.cjs` — 24 permission-policy assertions.
- PASS: `node scripts/validate-step74.cjs` — 63 API handlers and authorization invariants.
- PASS: `node scripts/validate-step76.cjs` — role codes, permission columns, active-state schema, and isolated DB-test coverage.
- PASS: `node --check scripts/test-permission-db.cjs` and `node --check scripts/validate-step76.cjs`.
- PASS: ZIP integrity check after packaging.

## Not run
- NOT RUN: PostgreSQL integration execution — no `DATABASE_URL` or connected test database was supplied.
- NOT RUN: dependency installation, TypeScript/Next.js production build, live employee sign-in, and browser/API end-to-end tests.

## Scope note
This step provides a stronger, runnable PostgreSQL test harness; it does not claim that the live ERP database or employee accounts have been tested. Run `npm run test:permission-db` against a dedicated test database to execute the DB matrix.
