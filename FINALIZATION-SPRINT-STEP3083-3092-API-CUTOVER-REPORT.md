# STEP3083–3092 — Test/Live API cutover inventory

## Work performed
Audited all API route handlers to define the exact server-side surface that must be converted before Owner Preview/Test Mode can be safely enabled. Added a repeatable audit script and npm command:

- `source/step151work/scripts/audit-test-mode-cutover-step3083-3092.cjs`
- `npm run audit:test-mode-cutover:step3083-3092`

## Verified findings
- 47 API route files and 80 exported HTTP method handlers.
- 125 direct `pool.query()` / `pool.connect()` call sites within API route files.
- 43 route files import the shared DB module.
- Only 10 routes call `withTransaction`; 37 route files have no transaction wrapper call site.
- Audit assertions: **10/10 PASS**.

The earlier whole-runtime inventory counted 139 direct pool calls across runtime source; this new report narrows the count to API route files only (125). These are different scopes, not contradictory totals.

## Implementation decision
No superficial Test Mode toggle was added. A safe cutover requires authenticated server-side request context, mode-specific pool selection for both query and transaction clients, Super Admin authorization, an independently provisioned `TEST_DATABASE_URL` with no fallback to `DATABASE_URL`, and separate policies for exports/uploads/background jobs and login throttling. Every API route and shared helper must be covered before Test Mode can be enabled. Until then, Test Mode remains unavailable and test writes must never reach Live data.

## Limits
This was static source analysis only. No database connection, migration, production build, browser acceptance, or live business data was accessed. The 10/10 score validates the inventory assertions, not Test Mode implementation or release readiness.

## Release status
Finalization Sprint Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE. Existing blockers remain: dependency install/build, real PostgreSQL migration and workflow tests, complete Test/Live isolation, and staging UAT.

## Release gate rerun in this session
The existing runtime-source release audit was rerun: **7/10 PASS, 3 blockers** (Owner Preview/Test Mode absent, isolated Test/Live database/storage boundary absent, local Next.js/TypeScript binaries absent). The focused API cutover audit passed 10/10. Neither result is a production build or runtime Test Mode test.

## Consolidated suite attempt
`npm run validate:consolidated` was started but exceeded the 120-second execution limit during the long historical validator chain (the captured terminal output reached STEP149 before timeout). Therefore the consolidated suite result is **INCOMPLETE / NOT VERIFIED** for this session. The focused STEP3083–3092 audit did complete with 10/10 PASS.
