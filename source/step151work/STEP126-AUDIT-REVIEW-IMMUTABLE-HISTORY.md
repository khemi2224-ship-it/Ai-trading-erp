# STEP126 — Audit Review Immutable Event History

## Delivered
- Added migration `042_audit_exception_review_event_history.sql`.
- PostgreSQL trigger writes a history event whenever a review case is created or updated.
- Captures CREATED, APPROVED, REJECTED, RESOLVED and generic UPDATED events, actor, timestamp, and before/after lifecycle snapshots.
- Event rows are append-only: database trigger rejects UPDATE and DELETE attempts.
- Review API exposes history using `GET /api/audit-exceptions/reviews?historyId=<review UUID>` and requires `audit:view` permission.
- Review screen loads event history on demand for each case, including actor and timestamp.
- History queries are ordered newest-first and limited to 200 events per case.

## Safety
- This feature records review activity only. It does not modify customer, vendor, invoice, stock, payment, receipt, or journal source transactions.
- Existing submitter/reviewer separation and review permissions remain in force.
- History is only visible to users with audit view permission.

## Apply
Run the normal migration runner after configuring the database connection: `npm run db:migrate`. Migration 042 is automatically discovered and checksum-tracked. No migration was applied in this build environment because no live `DATABASE_URL` was provided.

## Validation
Run `npm run validate:step126` or `npm run validate:consolidated`. The STEP126 validator checks migration, trigger, append-only guard, permission gate, bounded history API, and UI integration. These are static integration checks, not a substitute for live PostgreSQL trigger testing.
