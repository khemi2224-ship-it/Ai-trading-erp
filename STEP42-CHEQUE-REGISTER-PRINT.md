# Step 42 — Cheque Register Print View

- Added a print-friendly Cheque Register action alongside CSV export.
- Print output uses the currently loaded cheque rows, so active status, direction, and date filters are respected.
- Includes cheque direction, number, bank, date, party, amount, status, applied filter summary, record count, and total amount.
- Dynamic text is HTML-escaped before being written to the print document.
- No database migration required.

Validation: ZIP integrity checked. Full Next.js build and live PostgreSQL integration tests remain outstanding.
