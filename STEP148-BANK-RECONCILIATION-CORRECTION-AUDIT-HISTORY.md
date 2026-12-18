# STEP148 — Bank Reconciliation Correction Audit History

- Added a read-only correction-event history to the Bank Reconciliation screen.
- Events are scoped to the selected bank account and the chosen date window.
- Each row shows statement period, bank account, action, operator, event timestamp, affected transaction count, and recorded reason.
- The history is read using `bank-reconciliation:view`; reopening remains an edit operation protected by `bank-reconciliation:edit`.
- Original correction events are read from `bank_reconciliation_correction_events`; this feature does not update or delete audit rows.
- Added source-level validation in `scripts/validate-step148.cjs`.

## Verification boundary

Source-level checks do not prove live PostgreSQL behavior, role assignment correctness in a deployed database, or production build success. Apply migrations through the normal deployment process and verify using real view-only and edit-enabled test users before production use.
