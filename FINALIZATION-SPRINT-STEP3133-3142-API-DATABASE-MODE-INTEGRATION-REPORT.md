# AI TRADING ERP — STEP3133–3142 API Database Mode Integration

Date: 13 December 2026  
Status: IMPLEMENTED IN SOURCE; STATIC CONTRACT TESTS PASS; RUNTIME ACCEPTANCE PENDING

## Changes made
- Integrated `withRequestDatabaseMode()` into all **45 business API route files** and their **78 exported HTTP handlers**. The additional Super Admin-only mode-control endpoint is a separate, intentionally unwrapped control-plane route.
- Kept public login and logout routes outside the mode wrapper so authentication entry/exit remains on the Live database.
- Added `/api/settings/database-mode` as a control-plane endpoint. Both GET and POST require a currently authenticated `SUPER_ADMIN`; POST accepts only `LIVE` or `TEST` and delegates to the signed, HttpOnly mode-cookie helper.
- Kept session, user, and permission authorization reads pinned to `LIVE` in `src/lib/auth.ts`.
- Kept database selection request-scoped through `AsyncLocalStorage`; default remains `LIVE`. A TEST selector is signed, expires after one hour, is revalidated against the current Super Admin session/version, and fails closed if invalid.
- Updated the prior static foundation/auth/session tests so they verify the new integration rather than asserting that no routes are wrapped.

## Verification performed
- `node --check` on the integration and test scripts: PASS.
- `npm run test:api-database-mode:step3133-3142`: **52/52 PASS** (45 private route files; 78 private handlers; 48 total route files after adding the control endpoint).
- `npm run test:db-mode-foundation:step3093-3102`: **10/10 PASS**.
- `npm run test:live-auth-boundary:step3103-3112`: **10/10 PASS**.
- `npm run test:db-mode-session:step3123-3132`: **13/13 PASS**.
- Updated legacy source-quality validators for the new wrapped route export shape: STEP572–971 **404/404** plus 8/8 regressions; STEP972–1971 **1,033/1,033** plus 8/8 runtime regressions.
- Updated route readiness inventory: 48 route files, 82 HTTP handlers, 46 authenticated routes (45 wrapped business routes plus the separate control endpoint), 0 missing visible auth-helper calls, and 45 wrapped business routes; static audit **10/10 PASS**.

## Important limitations / release blockers
- These are source/static contract tests, not a TypeScript compile, running Next.js server test, browser test, or database isolation test.
- No configured/verified `TEST_DATABASE_URL` or staging PostgreSQL instance is available in this environment. TEST mode therefore remains unavailable unless a separate database is provisioned; no fallback to Live is allowed.
- Must still test cross-mode isolation with real separate databases, including every API route, uploads/exports/files, scheduled/background jobs, and any direct database access outside the wrapped route handlers.
- No successful dependency installation or production build is established; local Next.js/TypeScript binaries were previously missing and npm registry DNS was unavailable.
- No live database or business data was accessed or changed.

## Release decision
This batch closes the source-level API route wrapper integration gap, but it does **not** make Test Mode runtime-accepted and does not complete Finalization Sprint Phases 1–6. ERP remains **NOT APPROVED FOR LIVE BUSINESS USE**. Continue with isolated PostgreSQL setup, compile/build, and cross-mode runtime acceptance before any release claim.
