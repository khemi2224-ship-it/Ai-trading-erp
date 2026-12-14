# Step 52 — Invoice balance, returns and ageing fixes

## Changes made
1. Separated initial invoice payment (`initial_paid_amount`) from cumulative paid amount (`paid_amount`).
2. Re-defined `credited_amount` as posted return/credit value rather than the original unpaid balance.
3. Updated new sales and purchase invoice posting to store the initial payment and zero credit amount.
4. Updated sales/purchase return posting to credit the original invoice/bill.
5. Updated ageing to calculate balances using initial payment, allocations and returns dated on or before the report date.
6. Added strict two-decimal validation to customer receipt, supplier payment and each manual allocation.
7. Removed aggregate `FOR UPDATE` clauses from return item queries; the parent invoice/bill is locked before aggregation.
8. Updated invoice list Due values to show `net - paid - credited`.
9. Added migration `040_invoice_credit_and_ageing_fix.sql` and documented migration order.

## Important migration note
Back up the database first. Apply migration 040 once after migrations 006, 007, 008, 010, 011, 012, 035, 036, 038 and 039. The migration converts the previous `credited_amount` due snapshot into `initial_paid_amount` and resets `credited_amount` to zero before the new return-credit meaning is used.

## Validation status
Source-level assertions and archive integrity are checked for this package. A full Next.js build and live PostgreSQL migration/transaction tests are not claimed; they remain required before production use.
