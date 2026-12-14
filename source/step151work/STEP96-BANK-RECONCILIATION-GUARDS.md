# STEP96 — Bank reconciliation safeguards

## Changes
- Statement opening and closing balances must be finite monetary values with no more than two decimal places.
- Reconciliation requests are limited to 500 unique, syntactically valid UUID transaction IDs.
- Only bank receipt/payment and bank transfer movement types can be reconciled.
- Selected transaction amounts are revalidated from the locked database rows before the statement arithmetic is accepted.
- Existing bank-account and transaction row locks, transaction rollback, and client release are preserved.

## Validation
Run `npm run validate:step96` and `npm run validate:consolidated`.
These are static source checks; they do not replace PostgreSQL integration tests or a production build.
