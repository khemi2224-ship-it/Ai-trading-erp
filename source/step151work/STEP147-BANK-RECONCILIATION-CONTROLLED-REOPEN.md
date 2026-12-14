# STEP147 — Bank Reconciliation Controlled Reopen

## Purpose
Allow an authorized bank-reconciliation editor to correct a finalized statement without deleting its original history.

## Behavior
- Reopening requires `bank-reconciliation:edit` permission and a reason of 10–1000 characters.
- The statement and bank account are locked during the operation.
- Only a `FINALIZED` statement can be reopened; a second reopen is rejected.
- All active statement transactions must still be marked reconciled and belong to the statement's bank account. If any row differs, the transaction rolls back.
- The original statement header and statement-item rows remain. Item rows are marked inactive, the statement status becomes `REOPENED`, and the corresponding bank transactions are released for a corrected reconciliation.
- A correction event records the reason, operator, timestamp and affected transaction count.
- A corrected statement can subsequently be finalized for the same account and period. Only one statement for that period may be `FINALIZED` at a time, and a transaction may belong to only one active reconciliation.

## Migration
Apply `migrations/051_bank_reconciliation_controlled_reopen.sql` after migration 050.

## Validation
Run `npm run validate:step147` and `npm run validate:consolidated`.

## Limitations
The source-level validator does not replace a live PostgreSQL migration/API test. The migration has not been applied to a live database in this work session, and no production build was run because dependencies are not installed in this workspace.
