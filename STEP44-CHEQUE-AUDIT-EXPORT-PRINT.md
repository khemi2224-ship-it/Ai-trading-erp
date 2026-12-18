# Step 44 — Cheque Audit History Export & Print

- Adds CSV export for cheque status audit history, respecting the current search text.
- Adds a printable audit-history report, also respecting the current search text.
- Escapes user/database values before writing the print document.
- No database migration required; existing cheque status history is reused.

Validation: source-level change only. Run the project dependency install, TypeScript/build checks, and PostgreSQL integration tests before production use.
