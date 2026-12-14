# AI TRADING ERP — Finalization Sprint Checkpoint

Date: 13 December 2026
Status: IN PROGRESS — NOT APPROVED FOR LIVE BUSINESS USE

## User target
Complete Phases 1–6 in dependency order before defining the next target. Preserve existing approved screens/designs, historical packages, and future feature requirements. Do not claim a phase complete without execution evidence.

## Current-turn verification performed
- Latest initial Finalization Sprint Master ZIP materialized from Library.
- Outer archive integrity: `unzip -t` PASS (no compressed-data errors).
- `npm run validate:consolidated`: PASS (command completed with exit code 0 in this session; output includes the existing 1,000/1,000 static audit checks and 8/8 scripted regression checks, plus focused migration and backup/restore tests).
- `npm run check:production-setup`: PASS in check-only mode. This verifies declared configuration, not an actual install/build.
- `npm run check:build`: BLOCKED, exit code 2; TypeScript compiler and Next.js CLI unavailable.
- `npm ci --no-audit --no-fund`: timed out after 120 seconds. No successful clean install.
- `npm ping`: BLOCKED by DNS EAI_AGAIN resolving registry.npmjs.org.
- `psql`, `postgres`, and `docker`: unavailable in this execution environment.
- No real PostgreSQL database, live business data, or cloud backup target was accessed or changed.

## Six-phase release gate

| Phase | Status | Evidence / blocker |
|---|---|---|
| 1. Source, dependencies, production build | PARTIAL / BLOCKED | Archive verified; config preflight passes; dependency install blocked by DNS; production build not run successfully. |
| 2. PostgreSQL and migrations | BLOCKED | No PostgreSQL client/server or Docker; real staging migrations, rollback, and transaction tests not run. Offline migration checks pass. |
| 3. Login, roles, Test Mode, master data | PARTIAL / NOT ACCEPTED | Static and scripted checks exist; real browser/API role and Test Mode isolation acceptance remains pending. |
| 4. Purchase, stock, sales, returns, accounting | NOT ACCEPTED | Real DB transaction workflows, ledger/stock reconciliation, FIFO allocations, salesman-only settlement behavior not end-to-end verified. |
| 5. Reports, UI, invoice, mobile | NOT ACCEPTED | Report calculations and approved QR invoice, PDF/print, Urdu/English, desktop/mobile browser acceptance pending. |
| 6. Security, backup/restore, UAT, release | PARTIAL / NOT ACCEPTED | Offline safety checks pass; real encrypted backup and isolated restore, security acceptance, UAT and release evidence pending. |

## Required next actions, in order
1. Restore reliable npm registry/DNS access or provide an approved offline dependency cache; complete clean `npm ci`.
2. Run TypeScript checks and Next.js production build; fix all blocking diagnostics.
3. Provision isolated staging PostgreSQL and run migrations, rollback, idempotency, and integrity checks.
4. Execute API/auth/permissions and Test Mode isolation acceptance against staging.
5. Execute full business workflows with synthetic data and reconcile stock, customer/vendor ledgers, cash/bank/cheques, FIFO ageing, DSR and P&L.
6. Browser acceptance for all screens, invoice/QR, print/PDF, Urdu/English and mobile/desktop.
7. Perform real encrypted backup and restore to a separate staging database; run security, performance, UAT and bilingual manual checks.
8. Freeze release candidate only after all critical gates pass; then create the final consolidated Master ZIP.

## Important interpretation
The 1,000-point audit and offline validators are not equivalent to a working ERP. Phases 1–6 are not complete. This checkpoint records verified work and blockers honestly; it does not declare production readiness.

## Additional verification — continuation session (13 December 2026)
The following newly discovered release-gate scripts were executed against the bundled source:
- `npm run preflight:dependencies:step2973-2982`: PASS, 10/10.
- `npm run validate:install-contract:step2983-2992`: PASS, 10/10; 223 locked packages.
- `npm run validate:logging:step2993-3002`: PASS, 10/10 standards checks and 8/8 safe-logger assertions.
- `npm run check:build-readiness:step3003-3012`: 9/10 configuration checks passed; toolchain availability correctly reports BLOCKED because local Next.js/TypeScript binaries are absent. This is not a production build.
- `npm run check:runtime-env:step3013-3022`: PASS, 10/10 using synthetic fixtures only.
- `npm run test:install-preflight:step3023-3032`: PASS, 10/10.

These are offline/static/preflight checks. They do not remove the earlier network/DNS blocker, do not establish a successful clean dependency installation, and do not substitute for a PostgreSQL-backed production build or live workflow acceptance. The six-phase release gate remains IN PROGRESS and NOT APPROVED FOR LIVE BUSINESS USE.

## Additional verification and code correction — continuation (13 December 2026)

### Offline regression suite
- Re-ran `npm run validate:consolidated`: PASS, exit 0. Output confirms STEP972–1971 audit 1,015/1,015 and 8/8 scripted regression checks across 47 API routes, 34 UI components, 6 services, 8 shared libraries, 24 migrations, 48 schema tables and 13 project artifacts; the new login-throttling regression is 10/10. Earlier focused validators in the chain also completed successfully.
- Re-ran dependency preflight: PASS, 10/10.
- Re-ran install contract: PASS, 10/10; 223 locked packages.
- Re-ran logging standards: PASS, 10/10; safe logger assertions 8/8.
- Re-ran runtime environment policy: PASS, 10/10 synthetic-fixture checks.
- Re-ran install preflight: PASS, 10/10.

### Defect found and corrected
- The build-readiness script printed a failed toolchain-availability check (9/10) but returned exit code 0 because its exit-code expression ignored the final check.
- Corrected `scripts/check-build-readiness-step3003-3012.cjs` so **any** failed readiness check, including missing local Next.js/TypeScript binaries, returns exit code 1.
- Verified after correction: readiness command returns exit 1 while required binaries are absent; the production build guard returns exit 2 and clearly identifies both missing tools. This is an intentional honest blocker, not a passing build.

### Remaining release blockers (unchanged)
- No successful clean `npm ci`; local npm cache is empty and prior registry access failed with DNS `EAI_AGAIN`.
- No Next.js production build or TypeScript compilation possible until dependencies are installed.
- PostgreSQL client/server and Docker are unavailable; no real migration/rollback or database-backed workflow tests run.
- Browser/device acceptance, invoice QR/PDF/print, bilingual UAT, encrypted backup/restore to isolated staging, and release approval remain pending.

The six-phase target remains IN PROGRESS and NOT APPROVED FOR LIVE BUSINESS USE. The build-readiness exit-code correction improves release-gate reliability; it does not remove external environment blockers.

## Additional continuation verification — offline install gate (13 December 2026)

- Re-ran `npm run validate:consolidated`: PASS, exit code 0. The full historical static/regression chain completed, including the 1,000/1,000 static audit and 8/8 scripted regression checks.
- Re-ran `npm run check:production-setup`: PASS in check-only mode; it verifies environment and lockfile declarations only, and explicitly performs no install/build.
- Re-ran `npm run check:build-readiness:step3003-3012`: 9/10 checks; correctly reports missing local Next.js/TypeScript binaries as BLOCKED.
- Re-ran `npm run check:runtime-env:step3013-3022`: PASS, 10/10 synthetic-fixture policy checks.
- Re-ran `npm run test:install-preflight:step3023-3032`: PASS, 10/10 safety/contract checks.
- Attempted a deterministic offline clean install: `npm ci --offline --ignore-scripts --no-audit --no-fund`. It failed immediately with `ENOTCACHED` for the locked `zod@3.25.76` tarball. This confirms the local npm cache does not contain the required dependency set; no successful install occurred.

No production build, PostgreSQL migration, live database workflow, browser/device acceptance, or release UAT is claimed. All six phases remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE. No live business data was touched.

## Additional continuation — release-gate source audit STEP3033–3042
- Added `scripts/audit-release-gates-step3033-3042.cjs` and npm command `audit:release-gates:step3033-3042`.
- Executed the audit: 5/10 checks passed and 5 release blockers were detected (expected exit 1).
- Positive static findings: 47 API handlers scanned; login/logout are the only expected public unauthenticated routes; session cookie HttpOnly/SameSite and production Secure settings are present; JWT issuer/audience/expiry/algorithm are constrained; baseline browser security headers are present.
- Newly confirmed gaps: no login brute-force throttling/lockout; no runtime Owner Preview/Test Mode; no isolated Test Mode database/storage boundary; no full standalone user/admin manuals; local Next.js/TypeScript build binaries absent.
- This audit uses runtime-source-only matching for Test Mode, so documentation and the audit script itself cannot falsely satisfy the implementation check.
- No production DB, live records, or external hosting were accessed. Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.


## Additional continuation — login brute-force protection STEP3043–3052

### Implemented in source
- Added migration `source/step151work/migrations/053_login_brute_force_rate_limit.sql` to create persistent `login_attempt_limits` storage with a non-negative attempt counter and update index.
- Added `source/step151work/src/lib/login-rate-limit.ts`: database-backed atomic upsert, 15-minute attempt window, temporary block after 8 failed attempts for 15 minutes, and HMAC-SHA256 identifiers so raw usernames/client addresses are not stored.
- Integrated the guard into the login API: blocked attempts return HTTP 429; failed credentials increment the counter; successful login clears the matching counter.
- The login route uses `x-real-ip` only (not the client-controlled first entry of `X-Forwarded-For`). Production deployment must ensure the trusted ingress proxy overwrites `x-real-ip`; if unavailable, the normalized username remains the rate-limit key.
- Added offline regression script `scripts/test-login-rate-limit-step3043-3052.cjs` and wired it into `npm run validate:consolidated`.

### Verification performed
- Focused login-throttling source regression: **10/10 PASS**.
- `npm run db:migrate -- --check-only`: **PASS**, 24 migration files checked; no database connection opened and no migration applied.
- `npm run validate:consolidated`: **PASS**, exit 0; STEP972–1971 now reports **1,015/1,015** static audit checks and 8/8 existing regression checks; the added login-throttling regression reports 10/10.
- Release-gate audit rerun: **6/10 PASS; 4 blockers remain** (runtime Owner Preview/Test Mode absent, Test Mode data isolation absent, standalone bilingual manuals absent, and local Next.js/TypeScript build binaries absent).

### Important limits
The login change has source-level/offline verification only. PostgreSQL concurrency, expiry behavior under a real clock, migration execution/rollback, and browser login acceptance have **not** been tested because PostgreSQL and installed application dependencies are unavailable in this environment. This implementation must be validated on staging before production use.

All six finalization phases remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE. No live business data or production database was accessed or changed.

- Detailed command output files for the login-throttling regression, migration preflight, and latest release-gate audit are stored inside `source/step151work/` and included in the Master ZIP.


## Test Mode isolation architecture audit — STEP3053–3062
- Static source scan found 47 API routes, 41 API route files with direct database access, 166 `pool.query`/`pool.connect`/`withTransaction` call sites, and 48 files importing the shared DB module.
- Current `src/lib/db.ts` creates one global pool from `DATABASE_URL`; no request-scoped LIVE/TEST database selection exists.
- A superficial UI toggle or request-body flag would be unsafe. The recommended design is a physically separate `TEST_DATABASE_URL`, a signed Super Admin-only session mode claim, and request-scoped database routing applied to every API/page/service path, with cross-mode isolation tests.
- No partial Test Mode switch was added because it could allow dummy stock/accounts to contaminate live data. The detailed architecture audit is included in this Master ZIP.

## UI module and Test Mode audit — STEP3053–3062
- Inspected ERP navigation, dynamic module metadata, manager imports and shell layout.
- Found 31 navigation entries; all non-dashboard routes have module metadata; all 34 imported manager components resolve to source files.
- No explicit module-placeholder branch was found in the dynamic renderer. This is a static mapping check only, not end-to-end functional acceptance.
- Confirmed three blockers: Owner Preview/Test Mode is not exposed; no persistent Live/Test mode indicator exists; no enforceable server-side Test Mode database boundary exists.
- Added `source/step151work/scripts/audit-ui-module-completeness-step3053-3062.cjs`; output is `source/step151work/STEP3053-3062-UI-COMPLETENESS-AUDIT.log`.
- Audit result: **4/7 PASS, 3 BLOCKERS**. Detailed report: `FINALIZATION-SPRINT-STEP3053-3062-UI-COMPLETENESS-REPORT.md`.
- Verification this turn: login throttling source regression 10/10 PASS; migration preflight 24 files PASS (no DB connection); consolidated offline validation PASS; production build attempted and failed to start because `next` executable is missing (exit 127).
- No PostgreSQL database or live business records were accessed or modified. All six finalization phases remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.


## Additional continuation — bilingual manuals and security regression STEP3063–3072
- Added standalone English + Roman Urdu employee and Super Admin manuals under `source/step151work/manuals/`. They cover actual current workflows, role controls, reporting, security, backup/restore and clearly marked release blockers. They are printable Markdown; PDF export was not performed.
- Corrected login success ordering: persistent failed-login counters are cleared before a session cookie is issued, avoiding a session being set before a later database error response.
- Manual validation: **10/10 PASS**. Login throttling regression: **10/10 PASS**. Consolidated offline validation: **PASS**, exit 0.
- Updated release-gate audit: **7/10 PASS; 3 blockers remain**. The manuals blocker is cleared. Remaining source-level blockers are missing runtime Owner Preview/Test Mode, missing enforceable Test Mode data isolation, and missing local Next.js/TypeScript binaries for build.
- Migration preflight is included as an offline check only; no migration was applied. PostgreSQL concurrency tests, production build, real workflow acceptance, browser/device checks, QR/PDF/print acceptance, encrypted backup/restore and UAT remain unverified.
- No live database or business data was accessed or changed. Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.

## Additional continuation — Test/Live boundary audit STEP3073–3082
- Added repeatable `audit:test-mode-boundary:step3073-3082` source audit.
- Current source inventory: 47 API handlers, 45 source files importing `lib/db`, and 139 direct `pool.query`/`pool.connect` call sites. The DB layer still creates one shared pool from `DATABASE_URL`; no request-scoped Test/Live resolver exists.
- Audit result: **10/10 assertions PASS**. This is an inventory/safety audit, not Test Mode implementation.
- Deliberately did not add a superficial toggle or client-controlled mode flag. Safe implementation requires a separately provisioned `TEST_DATABASE_URL` with no fallback to Live, server-verified Super Admin mode claims, request-scoped routing across all DB access paths, isolated file/export storage, and cross-mode isolation tests.
- Re-ran consolidated offline validation: PASS, exit 0 (1,015/1,015 historical audit checks and 8/8 scripted regression checks in output).
- Login throttling regression: 10/10 PASS; bilingual manual validation: 10/10 PASS; migration preflight: 12/12 PASS (offline only).
- No PostgreSQL migration was applied; production build remains blocked by missing local Next.js/TypeScript binaries. No live business data was accessed or changed. Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.

## Additional continuation — Test/Live API cutover inventory STEP3083–3092
- Added a repeatable route inventory at `source/step151work/scripts/audit-test-mode-cutover-step3083-3092.cjs` and registered `npm run audit:test-mode-cutover:step3083-3092`.
- Executed the inventory: **10/10 assertions PASS**.
- Exact API scope: 47 route files, 80 exported HTTP method handlers, 125 direct `pool.query/connect` call sites in API routes, 43 routes importing the shared DB module, and 10 routes using `withTransaction` (37 without a transaction wrapper call site).
- The previous 139 direct-pool count covered the broader runtime source tree; 125 is the narrower API-route-only count.
- No Test Mode switch was added because the current API layer is not request-scoped. A safe implementation must route every request and transaction client to a separate `TEST_DATABASE_URL`, enforce Super Admin mode authorization, prohibit fallback to the live DB, and isolate file/export/background-job behavior.
- No database, migration, production build, browser acceptance, or live data was accessed. The audit score verifies inventory assertions only, not Test Mode implementation.
- Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.
- Validation note for STEP3083–3092: `npm run validate:consolidated` was attempted but exceeded the 120-second execution limit while running historical validators (output reached STEP149). It is not recorded as a pass; only the focused API cutover audit completed 10/10.

## Request-scoped DB mode foundation STEP3093–3102
- Updated `source/step151work/src/lib/db.ts` with an `AsyncLocalStorage`-based LIVE/TEST context and a compatibility pool proxy. Existing pool calls will use the active context when a server route explicitly enters it; default behavior remains LIVE.
- TEST database selection fails closed unless both `DATABASE_URL` and `TEST_DATABASE_URL` are configured and point to different database identities. TEST has its own pool (max 5 connections) and PostgreSQL application name. Transaction clients are acquired from the active mode pool.
- Added `runWithDatabaseMode()` for future server-side route wrappers. **It is not yet integrated into any API route: 0/47 route files call it.** Consequently Test Mode remains disabled and all unwrapped traffic remains LIVE. This is deliberate; no client header or UI control can switch databases.
- Added `scripts/test-db-mode-foundation-step3093-3102.cjs` and `npm run test:db-mode-foundation:step3093-3102`. Focused static security-contract checks: **10/10 PASS**, including explicit confirmation that all 47 API routes remain unwrapped.
- TypeScript compilation was not run because local `tsc` is missing. No PostgreSQL server, TEST database, migration, production build, or browser tests were available/run. This foundation must not be treated as a completed Test Mode implementation.
- Next integration must wrap each authenticated route only after server-side session and SUPER_ADMIN authorization, then cover services, jobs, exports/uploads and storage. Cross-mode read/write isolation tests are mandatory before exposing a switch.
- No live database or business records were accessed or changed. Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.

## STEP3103–3112 — Live Authentication Boundary (2026-12-13)
- `src/lib/auth.ts` now forces session lookup, permission-map lookup, and permission enforcement queries through the LIVE database context.
- Added focused static validator `test:live-auth-boundary:step3103-3112`; result 10/10 PASS, plus Node syntax check PASS.
- This protects the identity/authorization boundary before business API routes are switched to request-scoped Test Mode.
- **0/47 API routes are wrapped. Test Mode remains inactive; all current routes default to LIVE.** No DB was contacted and no live data changed.
- Remaining: secure Super Admin mode selector/context, full private-route integration, cross-mode and real PostgreSQL tests, production build, workflow/UAT, invoice/UI and backup/restore verification.
- Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.

## STEP3113–3122 — API Route Mode-Readiness Inventory (2026-12-13)
- Added `source/step151work/scripts/audit-api-route-mode-readiness-step3113-3122.cjs` and package command `npm run audit:api-route-mode-readiness:step3113-3122`.
- Inventory result: **47 route files, 80 HTTP handlers, 45 private routes, 45/45 private routes with visible auth helper usage, 125 direct database call sites, and 0/47 route wrappers**.
- Login/logout lifecycle routes are separately classified and excluded from private business-mode switching.
- Focused audit: **10/10 PASS**; Node syntax check PASS.
- This is static readiness inventory only. Test Mode remains inactive; all routes default to LIVE. No database or live business data was accessed. Real route integration, cross-mode PostgreSQL isolation tests, build, workflow/UAT, invoice/UI and backup/restore verification remain outstanding.
- Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.

## STEP3123–3132 — Signed DB Mode Session Selector Foundation
- Added `source/step151work/src/lib/database-mode-session.ts` with a dedicated signed mode cookie and reusable request wrapper.
- TEST selection requires a current server-verified SUPER_ADMIN session, exact user/session-version match, and isolated TEST_DATABASE_URL. Cookie is HttpOnly, SameSite=Strict, Secure in production, and one-hour expiry.
- Invalid/stale TEST selection fails closed. Normal auth reads remain on LIVE.
- Focused static validator: **13/13 PASS**; Node syntax check: PASS.
- **0/47 API routes are wrapped and no mode switch is exposed. Test Mode remains inactive; all current routes default to LIVE.** This is only a secure selector/wrapper foundation, not end-to-end isolation.
- No TypeScript compile, PostgreSQL runtime test, migration, production build, browser test, or live-data operation was performed. Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.

## Additional continuation — API database mode integration STEP3133–3142 (13 December 2026)
- Integrated the signed request-scoped mode wrapper into all 45 business API route files and 78 business HTTP handlers; the additional Super Admin-only mode-control endpoint remains a separately protected, intentionally unwrapped control-plane route.
- Public login/logout remain unwrapped; a dedicated `/api/settings/database-mode` control endpoint allows only a currently authenticated Super Admin to select LIVE/TEST. Authentication/session/permission reads remain explicitly pinned to LIVE.
- Focused static checks: API integration 52/52, DB foundation 10/10, LIVE auth boundary 10/10, signed mode session 13/13; integration scripts pass `node --check`.
- Total API route files are now 48: 45 wrapped business routes, 2 public auth lifecycle routes, and 1 separately protected Super Admin mode-control route (46 routes require authentication).
- This is source integration only. No verified TEST_DATABASE_URL or staging PostgreSQL exists here; runtime cross-mode isolation, build/typecheck, browser tests, file/background job isolation and all real DB acceptance remain pending. TEST mode must remain unavailable until a distinct database is provisioned and verified.
- Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE. No live business data was changed.


## Additional continuation — Test Mode UI and safe availability gate STEP3143–3152

- Added a Super Admin-only database mode control in the ERP top bar, with clear LIVE/TEST labels and server-authoritative mode changes.
- Strengthened the mode-control GET endpoint: Test Mode is advertised as available only when `assertTestDatabaseIsolated()` confirms the configured TEST and LIVE database identities are distinct. Merely setting environment variables is no longer sufficient.
- Existing coverage remains 45/45 business API routes wrapped; login/logout and the database-mode control endpoint remain intentionally outside the business request wrapper.
- Static source regression: `npm run test:test-mode-ui-boundary:step3143-3152` — **10/10 PASS**. `node --check` — PASS.
- Static source scan found only one PostgreSQL Pool constructor, centralized in `src/lib/db.ts`.
- Test Mode is still unavailable until a real separate PostgreSQL database is provisioned and configured. No credentials were fabricated and no DB was accessed. Non-API server-rendered/background work defaults to LIVE; no claim is made that this UI switches jobs or all server work to TEST.
- TypeScript/Next.js build, real database isolation/concurrency tests, browser acceptance and UAT remain unrun. Phase 3 remains PARTIAL / NOT ACCEPTED; all six phases remain IN PROGRESS and the ERP is NOT APPROVED FOR LIVE BUSINESS USE.

## Additional continuation — Test Mode runtime boundary STEP3153–3162
- The Super Admin mode indicator now stays visible during loading and API failure. If server mode cannot be verified, it displays `MODE UNKNOWN · TRANSACTIONS NOT VERIFIED`, with no mode-switch controls until a valid status is loaded.
- Dashboard server-side business totals now execute inside the signed request database mode context, preventing the dashboard from silently showing Live totals during Test Mode.
- Audited all 45 business API wrappers, six service modules, shared pool construction, LIVE authentication/login throttling and server-action entrypoints. Business services use the caller-scoped pool or the shared mode-aware pool; only one PostgreSQL pool constructor exists in app source.
- Focused runtime-boundary audit: 10/10 PASS. UI boundary: 10/10; API integration: 52/52; DB foundation: 10/10; LIVE auth: 10/10; signed session: 13/13; route readiness: 10/10; STEP572–971: 404/404 + 8/8 + 18/18; STEP972–1971: 1,033/1,033 + 8/8.
- No TEST_DATABASE_URL, PostgreSQL staging, TypeScript compiler, or Next.js build binary is available. Build-readiness remains 9/10 and explicitly blocked. No real cross-mode DB, browser, UAT, backup/restore or production test was performed. Background work remains LIVE by default.
- Phase 3 remains PARTIAL / NOT ACCEPTED; all six Finalization Sprint phases remain in progress. ERP is NOT APPROVED FOR LIVE BUSINESS USE.


## Additional continuation — STEP3163–3172 ERP layout / branding mode isolation

- Corrected the ERP server layout so it resolves the signed Super Admin database-mode selector before loading company branding. The branding query now runs inside the same request-scoped LIVE/TEST database context as the dashboard and private business APIs.
- Added `source/step151work/scripts/test-layout-branding-database-mode-step3163-3172.cjs` and npm command `test:layout-branding-mode:step3163-3172`; final result 6/6 PASS.
- Expanded the whole-app runtime-boundary audit to assert both non-API database entrypoints (Dashboard and ERP layout) are mode-scoped; final result 12/12 PASS.
- Re-ran dependent checks: Test Mode UI 10/10; API integration 52/52; DB foundation 10/10; Live auth 10/10; signed DB session 13/13; runtime env policy 10/10.
- Build readiness remains 9/10 because local Next.js and TypeScript binaries are absent. No compile/build, PostgreSQL staging test, browser UAT, or real cross-mode isolation test is claimed.
- No production database or live business data was accessed or modified. The six-phase Finalization Sprint remains IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.
