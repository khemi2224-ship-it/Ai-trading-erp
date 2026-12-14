# Step 41 — Cheque Register CSV Export

- Added an Export CSV action to the Cheque Register.
- Export respects the currently applied status, direction, and date filters because it exports the rows currently loaded by the register.
- Includes cheque direction, number, bank, account name, date, party, amount, status, and remarks.
- Uses CSV quoting and UTF-8 BOM for spreadsheet compatibility.
- No database migration required.

Validation: ZIP integrity checked. Full Next.js build and live PostgreSQL integration tests remain outstanding.
