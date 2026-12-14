# AI TRADING ERP — Current Complete Project Backup

Snapshot scope: current source tree and project documentation through STEP 3172.

## Contents
- Full current application source (`src/`, `public/`, `messages/`).
- Database schema and migrations (`migrations/`, schema files).
- API/service scripts and automated validators (`scripts/`).
- Package manifests and lockfile.
- Existing ERP requirements, execution reports, validation logs, setup guide, and 7,058-task master plan/register.
- Next proposed 1,000-task target plan (STEP 2973–3972).

## Restore/use
1. Extract this archive into a new folder; do not overwrite a live business database.
2. Install the exact locked dependencies with `npm ci --no-audit --no-fund`.
3. Copy `.env.example` to `.env` and fill in private credentials locally. Never send `.env` or production secrets in a chat.
4. Review the README and deployment/setup guide before running anything.
5. Run offline validators first. Use a separate staging PostgreSQL database for migration and restore rehearsals.

## Latest continuation through STEP3163–3172
- ERP layout company-branding DB access now follows the signed request-scoped LIVE/TEST mode.
- Focused regression 6/6 PASS; expanded runtime-boundary audit 12/12 PASS; dependent UI/API/DB/auth/session/runtime-env suites pass.
- Build readiness remains blocked at 9/10 because Next.js and TypeScript executables are absent. No live PostgreSQL or production build was tested.

## Verified in this snapshot
- `npm run validate:consolidated` completed successfully.
- Consolidated historical static audit: 1,000/1,000 checks; scripted regression: 8/8.
- Current release gates include backup/restore safety and migration inventory/preflight/file-read/dry-run/JSON-manifest checks.
- ZIP archive integrity and SHA-256 manifest are supplied alongside this backup.

## Known limitations (do not interpret as production approval)
- `node_modules` is intentionally not included; install from `package-lock.json`.
- `npm run check:build` is blocked until TypeScript and Next.js dependencies are installed.
- No PostgreSQL server/client or configured staging DATABASE_URL was available for a live migration/transaction test.
- No browser acceptance test or cloud-provider backup/restore rehearsal was run.
- No production database was accessed or modified.

This is a source-and-documentation backup, not a database backup. It does not contain live customer, stock, cash, cheque, or ledger data.
