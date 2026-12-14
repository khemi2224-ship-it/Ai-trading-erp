# STEP93 — Customer and Supplier Advance Allocation Precision

## Finding
Advance-adjustment services rounded allocation values with `toFixed(2)` but did not first reject values containing more than two decimal places. A value such as `125.678` could therefore be silently rounded and posted as `125.68`, making the saved adjustment differ from the amount entered by the operator.

## Change
- Added a shared server-side allocation validator for customer and supplier advances.
- Rejects missing/blank invoice IDs, duplicate invoice/bill selections, non-finite values, zero/negative amounts, and amounts with more than two decimal places.
- Validation runs before opening the database transaction.
- Existing party-row locks, invoice/bill locks, balance ceilings, journal posting, and rollback behavior remain in place.

## Validation
Run `npm run validate:step93` or `npm run validate:consolidated`.
The STEP93 validator contains 9 static source assertions. These are source-level checks, not live PostgreSQL integration tests.
