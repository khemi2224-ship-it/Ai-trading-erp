# STEP127 — Central Activity History

## Delivered
- Added a read-only Activity History module and sidebar entry.
- Added `/api/activity-history`, protected by `audit:view` permission.
- Feed combines existing `audit_logs` entries with append-only audit exception review events.
- Supports source filtering, bounded text search, newest-first ordering and a maximum of 500 results.
- UI displays actor, timestamp, source, entity, action, and expandable before/after JSON details.
- Added indexes for audit-log time, actor/time and entity/time access patterns.

## Important coverage limitation
This is a central viewer, not proof that every ERP module currently records activity. Business events appear only when a module already writes to `audit_logs`; current repository search found an existing writer in the salesman settlement service. Audit review events are separately captured by the STEP126 append-only event trigger. Future steps should add transactional audit-log writes to each business module (sales, returns, purchases, receipts, payments, inventory, cash/bank, cheques, expenses, journal vouchers, master-data changes and user/permission changes).

## Safety
- GET-only endpoint; it does not mutate business or audit records.
- Requires `audit:view` permission.
- Search length is capped at 120 characters; result count is capped at 500.
- No live PostgreSQL test was possible without `DATABASE_URL` and a migrated database.
