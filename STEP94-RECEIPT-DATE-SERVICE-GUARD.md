# STEP94 — Customer receipt service-level validation

## Finding
The customer receipt HTTP route validated the receipt date, but the posting service did not independently validate the date or required posting identifiers. The vendor payment service already performed its own date validation.

## Change
- Added strict YYYY-MM-DD and real-calendar-date validation inside `postCustomerReceipt` before opening a database transaction.
- Added service-level checks for customer ID, cash/bank account ID, and posting user ID.
- Preserved two-decimal amount validation and the existing transaction/rollback flow.
- Added STEP94 checks to the consolidated validation script.

## Verification
- STEP94 source checks: 9/9 passed.
- Consolidated source checks: 78/78 passed.
- These are static source checks, not live PostgreSQL integration tests.
