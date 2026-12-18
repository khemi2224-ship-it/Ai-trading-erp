# STEP136 — Customer Receipt & Vendor Payment Reversal Audit

## Scope
Reviewed the customer receipt and vendor payment services, their API routes, the baseline schema, journal posting helper, and the consolidated validator suite.

## Confirmed controls
- Both posting services run inside a database transaction (`BEGIN` / `COMMIT`, with `ROLLBACK` on failure).
- Both services lock the customer/vendor master before posting.
- Both services lock the selected active cash/bank account and verify account type.
- Invoice/bill allocations are recorded in allocation tables and invoice paid amounts are updated in the same transaction.
- Unallocated balances are recorded as party advances.
- Both services create balanced journal entries through the shared accounting helper.
- Cash/bank movement is recorded with a source link to the posted receipt/payment.
- Allocation rows support `is_reversed`, journal entries support `REVERSED`, and source documents support `CANCELLED` statuses in the schema.

## Critical gap found — do not use cancellation statuses manually
There is no implemented customer-receipt or vendor-payment reversal/cancellation service or API route in the inspected source. The schema has status fields and reversal-capable allocation/journal columns, but this alone does not reverse invoice paid amounts, party advances, cash/bank balances, cashbook rows, and the original journal consistently.

Therefore, do not manually change receipt/payment status to `CANCELLED`, allocation `is_reversed`, or journal status to `REVERSED` in the database. Doing so can leave subledgers and cash balances inconsistent.

## Required next implementation batch
Implement a permission-protected, atomic reversal workflow for both source documents. It must:
1. Lock the source document, party, cash/bank account, source cashbook transaction, allocations, and original journal.
2. Reject already cancelled/reversed documents and reconciled cashbook transactions.
3. Restore each invoice/bill paid amount from active allocations and mark those allocations reversed.
4. Reverse the party advance amount exactly once.
5. Post a balanced reversal journal and link it to the original journal (`reversed_by_id`), marking the original journal `REVERSED`.
6. Record the opposite cash/bank transaction and update the cash/bank account balance safely.
7. Store cancellation user, timestamp, and reason; expose reversal history in the UI.
8. Add database-backed integration tests for full allocation, partial allocation plus advance, already-reversed, reconciled cashbook, and insufficient balance cases.

## Verification limits
This is a source-level audit. It does not prove database runtime behavior. PostgreSQL integration and production build remain unverified in this environment.
