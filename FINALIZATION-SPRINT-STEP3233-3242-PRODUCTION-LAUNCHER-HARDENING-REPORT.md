# AI TRADING ERP — STEP3233–3242 Production Owner Preview Launcher Hardening

Date: 14 December 2026

## Changes
- Corrected `RUN-OWNER-PREVIEW-WINDOWS.ps1` to start the already-built Next.js production server with `npm run start`; it no longer starts the development server.
- Added a fresh read-only PostgreSQL identity preflight immediately before app startup.
- Added a hard stop when `.next/BUILD_ID` is absent, so the launcher cannot silently start without a successful production build.
- Preserved `.env` credential loading, minimum secret/password checks, and restoration of the caller's inherited PowerShell process environment.
- Updated the Windows owner-preview instructions and added an eight-check production-launcher contract regression suite.

## Executed evidence
- `node scripts/test-owner-preview-production-launcher-step3233-3242.cjs`: **8/8 PASS**.
- `npm run validate:step3213-3222`: **11/11 PASS**.
- `npm run validate:step3203-3212`: **5/5 PASS**.
- `node scripts/validate-step3163-3172.cjs`: **9/9 PASS**.

## Limits / release decision
- Static source and contract checks only; Windows PowerShell is not installed in this environment, so the `.ps1` scripts have not been executed on Windows.
- `.next/BUILD_ID`, local Next.js and TypeScript binaries are absent. npm registry DNS previously failed with `EAI_AGAIN`, so dependency installation and production build remain blocked.
- PostgreSQL client/server and configured disposable database credentials are unavailable here. No real database preflight or migrations were run.
- Browser login, sample transactions, ledgers, reports, invoice output, mobile layout, and backup/restore remain unverified.
- **Phase 1 Owner Preview remains NOT COMPLETE and is not approved for live business use.**
