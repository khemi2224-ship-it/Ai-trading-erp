# Finalization Sprint STEP3243–3252 — Owner Preview TEST-default lock

Date: 14 December 2026

## Purpose
Remove the risk that an Owner Preview session with no mode cookie silently opens in LIVE mode. The Windows Owner Preview launcher now sets an internal process-only `OWNER_PREVIEW_MODE=1` flag. In that process, the absence of a signed mode cookie resolves to TEST only after the server rechecks that `TEST_DATABASE_URL` is configured and physically distinct from the LIVE/auth database.

## Changes
- `src/lib/database-mode-session.ts`: Owner Preview no-cookie sessions default to TEST after `assertTestDatabaseIsolated()`. Normal app sessions retain the existing LIVE default. Owner Preview cannot set a LIVE mode cookie.
- `src/app/api/settings/database-mode/route.ts`: status response exposes the preview-lock state; POST rejects LIVE selection with HTTP 403 while preview lock is enabled.
- `src/components/DatabaseModeControl.tsx`: persistent banner reads `TEST MODE · DUMMY DATA · PREVIEW LOCK`; Live Mode control is hidden during Owner Preview.
- `owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1`: sets the process-only safety flag for the launched app and restores the caller's prior value after exit.
- `owner-preview-tools/README-OWNER-PREVIEW-WINDOWS.txt`: documents the default TEST behavior and LIVE lock.
- `scripts/test-owner-preview-test-default-step3243-3252.cjs`: 10 focused static source-contract checks.

## Evidence
- STEP3243–3252 focused tests: 10/10 PASS.
- STEP3233–3242 launcher regression: 8/8 PASS.
- STEP3213–3222 database preflight/bootstrap regression: 11/11 PASS.
- STEP3203–3212 release audit regression: 5/5 PASS.
- STEP3163–3172 layout/branding regressions: 15/15 PASS.
- Current release-gate audit: 9/10 PASS; missing build dependencies remain the sole blocker.

## Important limitations
These are offline source-contract checks, not a running browser or PostgreSQL integration test. The current execution runtime lacks the local Next.js and TypeScript binaries, npm registry access previously failed with DNS `EAI_AGAIN`, and PowerShell/PostgreSQL are unavailable. Therefore the PowerShell launcher itself, actual production build, database preflight against real PostgreSQL, migrations, login, workflows, financial reconciliation, PDF/printing, mobile UAT and backup/restore have not been executed.

## Decision
This batch improves Owner Preview safety but does not complete Phase 1. Do not use the package for live business operations. Phase 1 remains open until the app is built and launched on the owner's Windows environment, TEST PostgreSQL is verified, workflows are reconciled, and the owner reviews the actual preview.
