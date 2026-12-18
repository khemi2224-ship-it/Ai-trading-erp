# STEP128 — Complete Business Module Activity Capture

## Delivered
- Added migration `044_business_activity_event_capture.sql`.
- PostgreSQL row triggers record INSERT, UPDATE and DELETE activity for operational masters, sales/purchase documents and lines, stock, cash/bank, receipts/payments, cheques, expenses, attachments and accounting tables.
- New `business_activity_events` is append-only; updates/deletes are rejected by a database trigger.
- Activity History API now combines legacy audit rows, new business-table events and audit-review events.
- Activity History screen has a dedicated “All business module changes” source filter.
- Password hashes and common token/secret fields are removed from event snapshots before persistence.
- Actor attribution uses transaction-local `app.user_id` / `app.user_name` when a caller supplies them; otherwise it infers common actor columns (`created_by`, `updated_by`, `approved_by`, `posted_by`, `closed_by`). Events without reliable actor context are clearly labeled `System / Unattributed`; the audit does not invent a person.

## Safety and limits
- Events are recorded in the same database transaction as the business write, so a failed transaction does not leave a false committed activity event.
- Trigger installation is idempotent and migration `044` is applied by the existing numbered migration runner.
- This step adds database capture; it does not retroactively reconstruct changes made before migration 044.
- No live PostgreSQL migration or trigger test was possible in this build environment because no `DATABASE_URL` was configured.
- Static source validation does not replace a live migration, role/permission test, or production transaction test.
