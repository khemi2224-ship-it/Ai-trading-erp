# Step 60 — Journal money precision guard

## Change
- Central `postJournalEntry` now rejects debit or credit amounts with more than two decimal places.
- It also rejects invalid/non-positive numeric GL account IDs before querying PostgreSQL.
- This shared guard applies to every workflow using the central journal posting service, not only manual journal vouchers.

## Validation
- Source-level checks and ZIP integrity are performed for this step.
- Production build and live PostgreSQL end-to-end tests remain pending; do not treat this as production certification.
