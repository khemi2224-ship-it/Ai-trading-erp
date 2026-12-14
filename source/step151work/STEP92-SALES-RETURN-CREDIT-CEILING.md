# STEP92 — Sales Return Credit Ceiling

## Finding
The sales-return endpoint limited returned quantities, but it did not explicitly limit the monetary credit created by a return against the original invoice's remaining creditable balance. The database constraint provided a last-resort guard, but users could receive a generic database error and the business rule was not explicit in the API.

## Change
- Read `credited_amount` while locking the original posted sales invoice.
- Validate the existing credited amount against the invoice net amount.
- Calculate remaining creditable balance as `net_amount - credited_amount`.
- Reject a new return whose value exceeds that remaining balance.
- Apply the credit update with a conditional database-side ceiling and require exactly one updated row.
- All checks and writes remain inside the same transaction, so a failed guard rolls back the return, stock and journal work.

## Validation
`npm run validate:step92` performs source-level assertions. This is not a live PostgreSQL integration test.
