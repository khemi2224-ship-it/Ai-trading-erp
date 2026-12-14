# STEP122 — Read-only Live Data Integrity Audit

This step adds an optional PostgreSQL audit runner for real business records. It checks customer/vendor allocation ownership, return-to-original-document ownership, allocation totals exceeding their receipt/payment, invoice payment fields exceeding net values, and missing journal links on posted financial documents.

## Run against the actual company database

1. Configure `DATABASE_URL` in the project's `.env` file (use the same database configured for the ERP).
2. Run `npm run audit:data:step122`.
3. Review every `REVIEW` result before attempting any correction.

The runner checks required tables, uses a read-only transaction, applies a 15-second per-statement timeout, prints counts rather than customer names or personal details, and never changes or deletes records. It exits without scanning if `DATABASE_URL` is absent. A zero count means only that the listed checks found no issue; it is not a guarantee that all possible data problems are absent.

## Validation

Run `npm run validate:step122` for static coverage checks, or `npm run validate:consolidated` for the full static validator suite. Static validation does not constitute a live database scan. No live scan is claimed unless the live audit runner is executed against the configured PostgreSQL database.
