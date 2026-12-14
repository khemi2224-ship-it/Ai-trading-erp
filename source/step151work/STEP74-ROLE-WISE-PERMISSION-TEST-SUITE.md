# STEP 74 — Role-wise Permission Test Suite

## Added
- Added `scripts/validate-step74.cjs` and the `npm run validate:step74` command.
- The suite scans each API route handler and checks the expected authorization action for GET, POST, and PATCH/other update methods.
- Dedicated authentication endpoints are checked as authentication-flow exceptions; employee user-management endpoints are checked for their Super Admin-only guard.
- Dynamic Order Booker/Salesman endpoints are checked for the appropriate permission action and their selected staff-module key.
- Permission action-to-database-column mapping, inactive-account rejection, Super Admin bypass, parameter-bound permission SQL, unique user/module permission rows, and Super Admin account restrictions are verified.

## Validation run
Command: `node scripts/validate-step74.cjs`

Result:
- PASS — 63 API handlers checked for method-appropriate authorization.
- PASS — all five permission actions and core authorization invariants verified.
- PASS — user-management Super Admin protections verified.
- ZIP archive integrity checked after packaging.

## Important limits
This is a static source-level test suite. It does not simulate actual employees signing in and does not prove database-backed allow/deny behavior. PostgreSQL integration tests, browser testing, dependency installation, and a production build remain outstanding.
