# STEP3283–3292 — Owner Preview Mode Selector Tamper-Resistance
Date: 14 December 2026

## Scope
Reviewed the signed database-mode selector and its control-plane endpoint for attempts to override TEST/LIVE routing through request headers, query parameters, forged cookies, stale sessions, or a non-Super-Admin request.

## Changes
- Added `scripts/test-owner-preview-mode-selector-tamper-step3283-3292.cjs`.
- Added npm commands `test:owner-preview-mode-selector:step3283-3292` and `validate:step3283-3292`.
- Added the new validator to `validate:consolidated`.
- The regression test verifies cookie-only request mode resolution, HS256 JWT verification with fixed issuer/audience, TEST-only selector acceptance, LIVE-backed session identity/version revalidation, fail-closed tamper handling, TEST database isolation, Super Admin control-plane authorization, Owner Preview LIVE lock, and HttpOnly/SameSite cookie attributes.
- No runtime mode-selection behavior was changed; this batch adds a regression guard around the existing signed selector implementation.

## Verification
- STEP3283–3292 mode-selector tamper-resistance checks: 10/10 PASS.
- STEP3273–3282 PostgreSQL pool boundary checks: 6/6 PASS.
- STEP3263–3272 runtime server-identity source checks: 8/8 PASS.
- STEP3253–3262 API route boundary checks: 4/4 PASS.
- STEP3243–3252 Owner Preview TEST-default checks: 10/10 PASS.
- STEP3213–3222 database preflight checks: 11/11 PASS.
- `package.json` JSON parse: PASS.

These are source/static contract checks. They do not constitute a live PostgreSQL test or browser security test.

## Remaining release gates
Dependency installation, production build, actual PostgreSQL connections and migrations, Windows launcher execution, browser login and owner review, financial workflow reconciliation, PDF/printing, mobile UAT, and backup/restore rehearsal remain NOT VERIFIED. Phase 1 Owner Preview is not complete and is not approved for live business use.
