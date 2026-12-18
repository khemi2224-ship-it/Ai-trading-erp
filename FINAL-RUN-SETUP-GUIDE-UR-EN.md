# AI TRADING ERP — Final Run Setup Guide

## Current release status
This is a source package, not a verified production release. The source-level consolidated validation passes, but dependency installation and the production build have not yet completed in the current build environment. PostgreSQL integration, browser acceptance, and backup/restore rehearsal also remain release gates. Do not enter real business transactions until those gates pass.

## Required software
- Node.js 20 or newer (Node 22 recommended)
- npm (comes with Node.js)
- PostgreSQL 15 or newer, with permission to create the required schema objects and `pgcrypto` extension
- A separate disposable TEST database for first installation and acceptance tests

## Windows setup (PowerShell)
1. Extract the ZIP to a folder such as `C:\AI-TRADING-ERP`.
2. Install Node.js 22 LTS and PostgreSQL 15+.
3. In PostgreSQL, create a dedicated empty test database and a database user with schema/extension permissions. Do not start with the live company database.
4. In the project folder, copy `.env.example` to `.env`.
5. Edit `.env`: set `DATABASE_URL` to a disposable development database (never the company live database). For Test Mode, create a second, separate PostgreSQL database and set `TEST_DATABASE_URL`; the application refuses Test Mode if it is missing or points to the same database. Set a unique `AUTH_SECRET` and a unique `ADMIN_PASSWORD` of at least 12 characters. Generate a secret using:
   `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`
6. Install dependencies exactly from the lockfile:
   `npm ci --no-audit --no-fund`
7. Apply the base schema:
   `psql "$env:DATABASE_URL" -f schema.sql`
   If your PostgreSQL installation does not expose `psql` in PATH, use pgAdmin's Query Tool or add PostgreSQL's `bin` directory to PATH.
8. Apply numbered migrations:
   `npm run db:migrate`
9. Create the first Super Admin:
   `npm run seed:admin`
10. Start the local app:
    `npm run dev`
11. Open `http://localhost:3000` and sign in using the username/password configured in `.env`.

## macOS / Linux setup
Use the same sequence. Copy the template with `cp .env.example .env`, edit `.env`, then run `npm ci --no-audit --no-fund`, apply `schema.sql`, `npm run db:migrate`, `npm run seed:admin`, and `npm run dev`.

## Production build gate
After the dependencies install successfully, run:
- `npm run validate:consolidated`
- `npm run build`

Or use `npm run setup:production`, which runs `npm ci` and then the production build. A successful build still does not prove that accounting workflows are correct.

## Required acceptance tests before live use
- Run base schema and all migrations on a clean PostgreSQL test database; rerun migrations to confirm checksum/idempotency behavior.
- Browser-test every module: create, edit, list, search, filters, validation, permissions, print and PDF/export paths.
- Reconcile sales, purchase, returns, stock valuation, receipts/payments FIFO, cheques, cash/bank, salesman settlement, DSR, ageing, Profit & Loss, Trial Balance and Balance Sheet.
- Test two-user concurrency, duplicate submissions, session expiry/revocation and audit history.
- Perform a database backup and restore rehearsal and verify the restored totals.
- Test desktop and mobile layouts and Urdu/English switching.
- Only after all gates pass, configure production hosting, HTTPS, production secrets, scheduled backups and monitoring.

## Security and data safety
- Never share `.env`, database URLs, passwords, `AUTH_SECRET`, backups or production credentials.
- Never run first-time migrations or acceptance tests against the live business database.
- Keep a verified backup before every production migration.
- Use test data in Owner Preview/Test Mode; confirm that it cannot post into live ledgers or inventory.
- The current package has not yet passed the production build, live PostgreSQL, full browser, or backup/restore gates.
