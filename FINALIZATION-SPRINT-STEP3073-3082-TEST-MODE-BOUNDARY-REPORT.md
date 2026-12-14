# AI TRADING ERP — STEP3073–3082 Test/Live Boundary Audit

Date: 13 December 2026
Status: AUDIT COMPLETE — TEST MODE IMPLEMENTATION NOT YET SAFE TO ENABLE

## Work performed
- Added repeatable source audit: `source/step151work/scripts/audit-test-mode-boundary-step3073-3082.cjs`.
- Added npm command `npm run audit:test-mode-boundary:step3073-3082`.
- Audited the current runtime DB layer, route inventory, direct pool access, and mode-selection hooks.
- Re-ran the consolidated offline validation, login throttling regression, bilingual manuals validator, and migration preflight.

## Test/Live boundary findings
- 47 API route handlers are present.
- 45 runtime source files import the shared `lib/db` module.
- 139 direct `pool.query` / `pool.connect` call sites were counted in runtime source.
- `src/lib/db.ts` creates one shared PostgreSQL pool from `DATABASE_URL`.
- No request-scoped DB mode resolver, Test Mode database URL resolver, or enforced Test Mode migration/storage boundary exists.
- The login throttle also uses the shared DB pool; a future Test Mode design must define whether authentication/rate-limit state is isolated or intentionally shared without leaking test records into live business data.

## Safety decision
No partial UI toggle, request-body mode flag, or fallback from `TEST_DATABASE_URL` to `DATABASE_URL` was added. With the present direct DB access pattern, such a shortcut could silently post dummy sales, stock movements, receipts, or ledger entries into Live data.

A safe implementation must include all of the following before enabling Owner Preview:
1. A separately provisioned `TEST_DATABASE_URL`; fail closed if absent and never fall back to `DATABASE_URL`.
2. Server-verified Super Admin authorization and a signed, short-lived session mode claim; never trust a client-supplied `mode` field.
3. Request-scoped database routing applied consistently to API routes, server components, services, transactions, jobs and background tasks.
4. Separate test-mode file/export storage and backup/restore targets.
5. Explicit persistent Live/Test indicator and confirmation when switching modes.
6. Cross-mode isolation tests proving that test writes cannot alter live stock, cash, bank, cheques, customer/vendor balances, reports or audit history.

## Validation evidence
- Test/Live boundary audit: 10/10 assertions PASS.
- `npm run validate:consolidated`: PASS, exit 0; output reports STEP972–1971 1,015/1,015 audit checks and 8/8 scripted regression checks.
- Login throttling source regression: 10/10 PASS.
- Bilingual manual validator: 10/10 PASS.
- Migration preflight: 12/12 assertions PASS; offline only, no PostgreSQL connection or migration application.
- Production build remains blocked because local Next.js and TypeScript binaries are absent; no successful dependency installation/build is claimed.

## Release status
The source audit is not a Test Mode implementation and is not UAT. No live DB or business data was accessed or changed. Finalization Phases 1–6 remain IN PROGRESS / NOT APPROVED FOR LIVE BUSINESS USE.
