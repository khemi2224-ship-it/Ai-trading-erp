# STEP142 — Cheque Allocation Conservation Guard

## Change
- After FIFO allocation, the cheque API now re-reads the linked customer receipt or supplier payment and its active allocations inside the same database transaction.
- It requires exactly one posted bridge record for the cheque.
- It verifies that allocated invoice/bill value plus unallocated advance equals the original cheque amount, compared in integer paisa.
- Any missing/duplicate/non-posted bridge or amount mismatch throws before commit, causing the enclosing transaction to roll back.
- No approved invoice layout or existing accounting journal design was changed.

## Validation
- `npm run validate:step142` checks the source-level reconciliation guard.
- `npm run validate:consolidated` includes STEP142.
- This is a source-level guard; live PostgreSQL concurrency and transaction tests remain a release gate.
