# Finalization Sprint STEP3143–3152 — Test Mode UI & Boundary

Date: 13 December 2026
Status: IMPLEMENTED — STATIC/SOURCE TESTED; NOT STAGING ACCEPTED

## Changes made
- Added `source/step151work/src/components/DatabaseModeControl.tsx`, a Super Admin-only client control mounted in the ERP top bar.
- The top bar now displays a clear `LIVE MODE · REAL BUSINESS DATA` or `TEST MODE · DUMMY DATA` label after authoritative server status is loaded.
- Mode changes use the existing authenticated control-plane API and reload the page after the server confirms the cookie change.
- The Test Mode control is disabled unless the server can validate both database URLs and confirm they identify distinct databases. The API's `testModeAvailable` value now comes from `assertTestDatabaseIsolated()`, not merely the presence of environment variables.
- The server continues to enforce Super Admin identity and signed, session-bound mode selection. The 45 business API routes remain wrapped; auth lifecycle and the mode-control endpoint remain deliberate control-plane exceptions.

## Verification performed
- `node --check scripts/test-test-mode-ui-boundary-step3143-3152.cjs`: PASS.
- `npm run test:test-mode-ui-boundary:step3143-3152`: **10/10 PASS**.
- Static audit confirms 48 API route files, 45 business routes wrapped, and the only `new Pool()` constructor in app source is the centralized `src/lib/db.ts`.

## Safety and limitations
- No `TEST_DATABASE_URL` was invented or configured. Test Mode remains unavailable until an operator provisions a separate PostgreSQL database and supplies valid configuration.
- No actual database connectivity, request-context concurrency, cross-mode data isolation, browser interaction, or external side-effect acceptance was possible in this environment.
- Non-API server-rendered pages and background scripts default to LIVE unless explicitly run inside the request-scoped mode context. This is intentional fail-safe behavior; the UI control does not claim to switch background jobs or arbitrary server-side work to TEST.
- Static tests do not replace TypeScript compilation, Next.js build, or staging acceptance.

## Release gate
Phase 3 remains PARTIAL / NOT ACCEPTED. Phases 1, 2, 4, 5 and 6 remain subject to the previously recorded build, PostgreSQL, workflow, browser, backup/restore and UAT blockers. ERP remains NOT APPROVED FOR LIVE BUSINESS USE until all critical gates pass.
