# Step 25 — Trial Balance

Added a Trial Balance API and screen. The report is as-of-date and includes all active Chart of Accounts accounts, aggregating only POSTED journal lines dated on or before the selected date. Each account's net balance is presented on its debit or credit side; totals and the difference are shown, with a balanced/unbalanced indicator.

No database migration is required; this uses `chart_of_accounts`, `journal_entries`, and `journal_lines` already defined in `schema.sql`.

Validation limitation: this archive is ZIP-integrity checked. A full Next.js production build and PostgreSQL integration test have not been run in this environment.
