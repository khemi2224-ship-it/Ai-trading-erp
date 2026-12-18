# STEP146 — Bank Reconciliation Statement Audit History

- Added migration 050 to persist each finalized bank statement reconciliation header, including account, period, statement opening/closing balances, selected ERP movement, difference, transaction count, operator, and timestamp.
- Persisted the exact reconciled transaction membership in a child table. A transaction can belong to only one saved statement.
- Prevented accidental duplicate finalization for the same bank account and statement period.
- Updated the bank reconciliation API to save statement header, transaction membership, and reconciled flags atomically in one database transaction. A row-count mismatch rolls the entire operation back.
- Added a read-only statement history table to the Bank Reconciliation screen, including the saved-item count.
- Existing statement balance validation remains: opening balance plus selected cleared movements must equal closing balance within PKR 0.01.

## Validation scope

`node scripts/validate-step146.cjs` performs source-level checks. This does not replace applying migration 050 against a real PostgreSQL database, API integration tests, or a production build.
