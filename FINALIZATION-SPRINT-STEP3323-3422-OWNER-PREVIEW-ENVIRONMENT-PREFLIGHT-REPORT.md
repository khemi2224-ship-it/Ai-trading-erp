# STEP3323–3422 — Owner Preview Environment Configuration Gate
Date: 14 December 2026

## Objective
Reduce Owner Preview setup risk before dependency installation or application startup. This is a 100-checkpoint batch organized into ten groups of ten regression assertions each; the number denotes the validation scope, not a claim that 100 independent product features were added.

## Implemented changes
- Added `source/step151work/scripts/owner-preview-env-preflight.cjs`, a dependency-free, read-only Node.js gate that can run before `npm ci`.
- Added dotenv-style parsing for comments, `export` prefixes, quoted values, and unquoted inline comments.
- Validates required configuration keys without printing values; rejects empty/placeholders, weak `AUTH_SECRET` or `ADMIN_PASSWORD`, malformed PostgreSQL URLs, production/live-looking database names, and identical configured development/TEST database identities.
- Integrated the gate into both Windows bootstrap and runtime launcher, so setup stops before dependency installation and runtime startup if configuration is unsafe.
- Added `check:owner-preview-env`, focused test and validation scripts, and included the new suite in `validate:consolidated`.
- Updated Windows instructions to explain the new dependency-free gate and its limits.

## Verification evidence
- STEP3323–3422 focused regression suite: **100/100 PASS** (ten groups, ten checks each).
- Previous focused Owner Preview suites rerun: 89/89 PASS across STEP3213–3313.
- Combined focused regression evidence: **189/189 PASS**.
- `package.json` parses successfully; source scripts are valid Node.js syntax.
- These are source/configuration regression checks. They do not establish real database connectivity or prove PowerShell execution on Windows.

## Safety and limitations
- The new gate is read-only and uses Node built-ins; it does not install dependencies, modify `.env`, connect to PostgreSQL, create/drop tables, or run migrations.
- Existing server-side PostgreSQL identity verification remains a separate required check after dependencies are installed.
- Actual npm dependency installation, production build, real PostgreSQL initialization/migrations, Windows PowerShell execution, browser login, sales/purchase/payment/return workflows, ledger and report reconciliation, PDF/printing, mobile UAT, and backup/restore remain **NOT VERIFIED** in this environment.
- Phase 1 remains **IN PROGRESS**. Owner review is required before approval. Phase 2 remains **NOT STARTED**.
