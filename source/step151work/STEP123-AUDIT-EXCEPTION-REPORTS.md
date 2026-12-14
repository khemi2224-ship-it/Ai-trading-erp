# STEP123 — Audit Exception Reports

## Purpose
STEP123 extends the STEP122 read-only integrity scan with a detailed exception report suitable for review by an accountant or developer.

## What it checks
The report returns up to 500 example records per check for: customer allocation party mismatches; vendor allocation party mismatches; sales-return/original-invoice customer mismatches; purchase-return/original-bill vendor mismatches; customer receipt and vendor payment allocation overruns; sales and purchase invoice paid/initial-paid/credited amounts above net amount; and posted sales returns, purchase returns, customer receipts, or vendor payments without journal entries.

## Output
When connected to PostgreSQL, the runner creates timestamped JSON and CSV reports under `reports/data-integrity/`. Each report records the generation time, check counts, whether any check was capped, and the records returned. CSV fields are quoted and escaped. Each check is capped at 500 records to keep reports manageable; a `500+` count indicates that further records may exist.

## Safety
The scan uses `BEGIN TRANSACTION READ ONLY`, a 20-second statement timeout, and rolls back the transaction. It does not repair, update, delete, or otherwise change business records. Missing `DATABASE_URL`, missing dependencies, or missing required tables cause a clear failure rather than a false clean result.

## Run
From the project folder, configure `DATABASE_URL` in `.env`, install project dependencies, then run `npm run audit:data:step123`. Generated reports are local audit outputs and should be reviewed before any correction is authorized.

## Validation limits
Static validation confirms query coverage, read-only transaction setup, output generation, report caps, and npm wiring. No live PostgreSQL records were scanned as part of this package build.
