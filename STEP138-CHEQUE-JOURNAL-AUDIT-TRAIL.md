# STEP138 — Cheque Journal Audit Trail

## Change
Cheque registration and subsequent accounting events previously reused `cheques.journal_id`. Each later clearance, bounce, or cancellation replaced the previous pointer, making the cheque record retain only the latest journal reference.

This step adds `cheque_journal_links`, an append-only relationship between each cheque and every accounting journal event. Registration, clearance, bounce, and cancellation now create separate links. The original `cheques.journal_id` remains the registration journal pointer and is no longer overwritten by later status events.

Migration `048_cheque_journal_history.sql` backfills the currently referenced journal as `LEGACY_CURRENT`. Historical journal links overwritten before this migration cannot be recovered from the current database. Fresh schema includes the new table and index.

Cheque settlement accounting dates now use PostgreSQL `CURRENT_DATE`, avoiding a UTC date differing from the business database's local date.

## Verification
Run `npm run validate:step138` and `npm run validate:consolidated`. These are source-level checks. Migration execution, PostgreSQL transaction tests, and production build remain unverified until a configured database and installed dependencies are available.
