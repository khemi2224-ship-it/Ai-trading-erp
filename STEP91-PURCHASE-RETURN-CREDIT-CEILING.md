# STEP91 — Purchase Return Credit Ceiling

## Finding
Purchase returns already validate returned quantities against the original invoice and available saleable stock. The invoice table also constrains `credited_amount` not to exceed `net_amount`, but a series of individually rounded partial returns could reach the database constraint as an opaque posting failure.

## Change
- Read and validate the original invoice's existing `credited_amount` under the existing `FOR UPDATE` invoice lock.
- Calculate the remaining creditable amount as invoice net less prior posted return credits.
- Reject a return whose calculated value exceeds that remaining amount, with the remaining balance in the error.
- Add a database-side condition to the credit update as a final guard.
- Keep return header, stock movements, vendor journal and invoice credit update in the same transaction.

## Validation
Run `npm run validate:step91` and `npm run validate:consolidated`.
These are source/static checks, not live PostgreSQL integration tests.
