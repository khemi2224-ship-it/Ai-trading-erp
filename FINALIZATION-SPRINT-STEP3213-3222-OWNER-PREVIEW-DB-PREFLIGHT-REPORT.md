# AI TRADING ERP — STEP3213–3222 Owner Preview Database Preflight

Date: 14 December 2026
Status: Database safety preflight implemented and unit-tested; actual PostgreSQL connections and Owner Preview remain blocked in this execution environment.

## Work completed

1. Added `source/step151work/scripts/owner-preview-db-preflight.cjs`.
   - Parses and normalizes PostgreSQL connection identities without exposing credentials.
   - Requires `DATABASE_URL` to identify a disposable dev/development/demo/preview/staging database and `TEST_DATABASE_URL` to identify a separate test/testing/preview database.
   - Rejects production/live-named database names and identical URL identities.
   - Opens read-only transactions and compares server-side `current_database()`, `inet_server_addr()` and `inet_server_port()` for both configured endpoints.
   - Makes no schema or business-data changes.
2. Added `scripts/owner-preview-initialize-db.cjs`. It initializes `schema.sql` transactionally only when both target databases are empty; if a database is non-empty, it verifies required core tables and preserves existing data. It never drops or truncates tables.
3. Added `scripts/test-owner-preview-db-preflight-step3213-3222.cjs` with eleven focused tests.
4. Registered `check:owner-preview-db`, `init:owner-preview-db`, `test:owner-preview-db:step3213-3222`, and `validate:step3213-3222` in `package.json`; included the new validator in `validate:consolidated`.
5. Improved `owner-preview-tools/START-OWNER-PREVIEW-WINDOWS.ps1`.
   - Reads configured database URLs from the project `.env`, removes optional surrounding quotes, and overrides inherited environment values only during the run.
   - Restores the caller's original environment variables afterward.
   - Checks both DB connections before build; builds before migrations; then migrates the disposable development/auth DB and isolated TEST DB separately.
   - Refuses to proceed when database names do not clearly identify disposable environments.
6. Added `owner-preview-tools/RUN-OWNER-PREVIEW-WINDOWS.ps1` to start the application with the project's `.env` values and restore the caller's prior PowerShell environment after the server exits.
7. Updated the Windows bootstrap README with the exact database naming and run order.

## Execution evidence

- STEP3213–3222 focused regression: **11/11 PASS**.
- STEP3203–3212 release-gate regression: **5/5 PASS**.
- STEP3163–3172 mode/layout validator: **9/9 PASS**.
- Ten selected earlier core ERP validation scripts exited successfully.
- Production setup check-only: PASS; no install or build was attempted.
- Migration offline preflight: **24 SQL migration files checked**, SHA-256 checksums printed; no DB connection opened.
- Current release-gate source audit: **9/10 PASS**, with the missing local Next.js/TypeScript binaries still correctly flagged.

## Remaining blockers

- `npm ping` fails with `EAI_AGAIN` resolving `registry.npmjs.org`; the dependency cache is empty/incomplete.
- Local Next.js and TypeScript binaries are absent; actual TypeScript compilation and Next.js build cannot run here.
- PostgreSQL client/server and Docker are unavailable; no database URLs are configured in this execution environment.
- The new PostgreSQL connectivity preflight has unit-tested logic but has NOT been executed against real PostgreSQL endpoints.
- No actual app launch, database migration application, login, synthetic sale/purchase/returns, cash/bank/cheque reconciliation, DSR/ageing/P&L verification, invoice PDF/printing, mobile UAT, or backup/restore rehearsal has been completed.

## Safety and release decision

No live or TEST database was connected or changed during this batch. The package remains **NOT APPROVED FOR LIVE BUSINESS USE**. Phase 1 Owner Preview is **NOT COMPLETE** until a real Windows build and separate disposable PostgreSQL databases are available, migrations run successfully, and the owner can inspect and test the actual app.
