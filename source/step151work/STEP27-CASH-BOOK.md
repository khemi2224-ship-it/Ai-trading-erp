# Step 27 — Cash Book

Added a read-only Cash Book report using the existing `cash_bank_accounts` and `cash_bank_transactions` tables. It supports date range and optional account filtering, opening balance (account opening balance plus movements before the selected start date), receipt/inflow totals, payment/outflow totals, closing balance, and chronological running balance per account. Bank transfers are represented as transfer-out and transfer-in movements on their respective accounts.

No database migration is required. The report reads the existing transaction records and does not create or modify accounting entries.

Validation performed: archive integrity check. Full Next.js production build and live PostgreSQL integration testing have not been completed in this environment.
