# AI TRADING ERP

Pakistani trading ERP foundation (PKR) built with Next.js, TypeScript and PostgreSQL.

## Honest implementation status

This repository contains a substantial ERP source foundation, but it is **not yet approved for live accounting or stock records**. It currently includes:

- Login/session foundation, dashboard, role-based permission checks and company branding settings.
- 32 manager components covering customers, vendors, order bookers, salesmen, vehicles, sales, sales returns, purchases, purchase returns, inventory, stock operations, receipts, vendor payments, cheques, cash/bank, cash book, expenses, accounting, reports, reconciliation and audit history.
- 48 API route files (82 HTTP handlers) and 24 numbered SQL migrations (006–053; gaps in numbering are intentional).
- The consolidated source-level suite currently reports 1,000/1,000 audit checks and 8/8 scripted runtime-regression checks; these are source-level checks, not live database or browser acceptance tests.

Passing source-level validators does **not** prove that the UI builds, database migrations run on a real PostgreSQL server, or all business workflows behave correctly end-to-end. A live PostgreSQL integration run, full production build, backup/restore rehearsal, and user acceptance testing are still required. Do not enter live business transactions until those gates pass.

## Requirements

- Node.js 20 or newer (Node 22 is also suitable)
- PostgreSQL 15 or newer (`pgcrypto` extension is used)
- npm

## Local setup

1. Create a PostgreSQL database and ensure the database user can create the required schema objects and extension.
2. Copy `.env.example` to `.env` and replace every placeholder. For local development, set `DATABASE_URL` to a disposable development database, never the production company database. If you intend to use Test Mode, create a second, separate PostgreSQL database and set `TEST_DATABASE_URL`; Test Mode remains disabled if it is missing or identifies the same database. Generate a unique `AUTH_SECRET` (at least 32 characters) and set a unique `ADMIN_PASSWORD` (at least 12 characters). The migration and admin-seed scripts load `.env`; Next.js also reads it. Keep `.env` private; it is excluded from the package repository by `.gitignore`.
3. Install locked dependencies: `npm ci`.
4. Apply the base schema: `psql "$DATABASE_URL" -f schema.sql` (or use your PostgreSQL client's equivalent).
5. Apply all numbered migrations in order: `npm run db:migrate`. The migration runner discovers the numbered files, records checksums, skips already-applied migrations, and stops if an applied migration's checksum changes. Back up the database first.
6. Create the first administrator: `npm run seed:admin`.
7. Start the development server: `npm run dev`.
8. Before any deployment, run `npm run validate:consolidated`, `npm run build`, and the database integration, security, backup/restore and business acceptance tests. A successful static validation run is not a substitute for these checks.

## Main application routes

- `/login` and `/dashboard`
- `/customers`, `/vendors`, `/order-bookers`, `/salesmen`, `/vehicles`
- `/sales`, `/sales-returns`, `/purchases`, `/purchase-returns`
- `/inventory`, `/stock-operations`
- `/receipts`, `/payments`, `/cheques`, `/cash-bank`, `/cash-book`, `/daily-cash-closing`, `/cash-adjustments`, `/bank-reconciliation`
- `/expenses`, `/journal-vouchers`, `/general-ledger`, `/trial-balance`, `/balance-sheet`
- `/ageing`, `/dsr`, `/profit-loss`, `/reports`
- `/settings`, `/salesman-settlements`, `/advance-adjustments`
- `/audit-dashboard`, `/audit`, `/activity-history`

## Validation commands

- `npm run validate:consolidated` — runs the consolidated source-level validators (including STEP85–STEP135).
- `npm run check:build` — checks whether local Next.js and TypeScript build dependencies are installed; it does not build the application.
- `npm run build` — performs the actual Next.js production build and requires installed dependencies.
- `npm run db:migrate` — applies numbered migrations to the configured PostgreSQL database; requires `DATABASE_URL`.
- `npm run check:production-setup` — checks Node/npm project setup and lockfile declarations without installing packages or changing the database.
- `npm run setup:production` — installs locked dependencies with `npm ci`, then runs the actual Next.js production build.

## Important safety notes

- Do not use a live company database for experimentation. Use a separate test database and a verified backup.
- Never share `.env.local`, database URLs, passwords, authentication secrets or production credentials.
- Migration 044 adds trigger-based business activity capture. It is not retroactive; historical activity before installation is not reconstructed.
- Some workflows and operational edge cases still need full UI-to-database testing. Refer to `STEP131-FINAL-COMPLETION-AUDIT.md` for the current audit findings and remaining release gates.

### STEP132 module routing guard

`npm run validate:step132` checks that every module registered in the ERP module registry has an explicit rendered route, that no route condition is orphaned, and that imported manager component files exist. It is included in `npm run validate:consolidated`. This is a source-level routing safeguard, not a browser or production-build test.


### STEP134 — Sales and Purchase Return selector reconciliation

`npm run validate:step134` checks that return-entry selectors aggregate repeated product lines by original invoice/product, calculate the invoice-discounted net rate for customer/supplier credit estimates, and only expose posted source invoices. The selectors now show one selectable row per product per invoice, matching the aggregation enforced by the posting APIs. This is source-level validation; run real invoice/return scenarios in a separate PostgreSQL test database before live use.


### STEP135 — Party ageing and reconciliation report performance

Migration `046_party_ageing_reconciliation_indexes.sql` adds eight idempotent PostgreSQL indexes for posted returns, active invoice/bill payment allocations, posted receipts/payments, posted journal entries, and party-tagged control-account journal lines. The same definitions are included in `schema.sql` for fresh installations. No financial data is modified. Apply migration 046 with `npm run db:migrate` on an existing database after taking a verified backup. `npm run validate:step135` checks migration/schema parity and preserves the ageing as-of-date and posted-journal filters. PostgreSQL query-plan performance still requires testing against a representative database.


## STEP137 update — receipt/payment reversal

- Migration `047_receipt_payment_reversal_audit.sql` adds receipt/payment cancellation audit fields. Migration `048_cheque_journal_history.sql` preserves cheque registration and subsequent accounting journal links without overwriting the original journal pointer.
- Customer receipts and supplier payments now have permission-protected atomic reversal APIs and UI actions. Reversals restore invoice/bill paid amounts and party advances when safe, post an opposite journal and cash/bank movement, and preserve the original record.
- Apply migrations before using this feature. Reconciled cashbook entries and advances already consumed by later transactions are deliberately blocked for manual review.
- Run `npm run validate:step137` or `npm run validate:consolidated`. These are source-level checks, not a substitute for PostgreSQL integration tests.


## Latest update — STEP138

Cheque accounting now keeps an append-only journal link for registration, clearance, bounce, and cancellation events. The cheque settlement accounting date uses PostgreSQL `CURRENT_DATE`. Apply migration 048 before using this update. Historical cheque records are backfilled with their currently referenced journal; previously overwritten journal references cannot be reconstructed.

## Latest source validation — STEP143

STEP143 blocks manual reversal of cheque-linked customer receipts and vendor payments. Such bridge documents must be reversed through the Cheque Register so the linked party allocations and cheque accounting are handled together. Run `npm run validate:step143`; it is also included in `npm run validate:consolidated`. Source-level checks pass; live PostgreSQL integration/concurrency testing and a production build remain outstanding.

## STEP162–181 — Authentication lifecycle security

The authentication lifecycle audit fixes the database-backed `SessionUser` result to include its session version and ensures employee deactivation/reactivation transitions revoke existing sessions. Password and active-state changes now share one conditional update inside the existing transaction and row lock. Run `npm run validate:step162-181` for the source/schema contract suite; it is also included in `npm run validate:consolidated`. These checks do not replace a live PostgreSQL integration run, browser session tests, or a production build.

## STEP1993–2032 one-go execution status

See `STEP1993-2032-ONE-GO-EXECUTION-REPORT.md` for the latest verified results and release blockers. Source-level checks passing does not mean the production build, PostgreSQL integration, browser acceptance, or backup/restore gates have passed. Do not use this package with live business data until those release gates are completed.

## STEP2353–2852 execution status

See `STEP2353-2852-500-TASK-EXECUTION-REPORT.md` and `STEP2353-2852-VALIDATION-LOG.txt`. Static validators and syntax checks passed, but dependency installation timed out and production build, PostgreSQL integration, browser acceptance, and backup/restore remain blocked. This package is not certified for live business use.

## Critical release milestone status (STEP2853–2892)

This package contains the latest offline code fixes and validation report. It is **not production approved**: dependency installation/build, PostgreSQL integration tests, browser acceptance, and real staging backup/restore are still required. See `STEP2853-2892-CRITICAL-RELEASE-MILESTONES-REPORT.md` before deployment.

## STEP2973–2982 dependency readiness update

The dependency manifest/lockfile preflight now passes 10/10 checks (`npm run preflight:dependencies:step2973-2982`). The consolidated source-level validator also exits successfully. A clean dependency install remains blocked in this environment because package tarballs are not cached; therefore the actual TypeScript and Next.js production build has not run. See `STEP2973-2982-DEPENDENCY-PREFLIGHT-REPORT.md` and `AI-TRADING-ERP-STEP2973-3972-PROGRESS.md` for evidence and release blockers.


## Latest continuation — STEP 2983–2992
- Install-contract checks: 10/10 passed across 223 locked package entries.
- npm pinned to 10.9.2; supported Node/npm engines declared.
- Offline npm ci remains blocked by ENOTCACHED and an empty npm cache; production build has not run.
- See STEP2983-2992-EXECUTION-REPORT.md for exact evidence and limitations.


## Latest continuation — STEP 2993–3002
- Added a central safe structured logger and migrated login failure logging away from raw error objects.
- Logging validator 10/10 and runtime leak regression 8/8 passed.
- Full consolidated historical validation exited 0.
- Actual TypeScript/Next.js build remains blocked pending dependency installation.

### STEP3163–3172 — Owner Preview mode and branding current-state checks
`npm run validate:step3163-3172` verifies that the Super Admin LIVE/TEST mode control is mounted in the ERP header, that LIVE/TEST/unknown labels are explicit, that TEST remains disabled until a distinct `TEST_DATABASE_URL` is verified, and that server-rendered branding uses the signed request database context. These are static source checks; actual PostgreSQL identity, migrations, browser operation and business workflows still require a live disposable TEST environment.
