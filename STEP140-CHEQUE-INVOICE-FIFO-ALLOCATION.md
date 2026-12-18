# STEP140 — Cheque to Invoice FIFO Allocation

## Implemented
- Inward cheque registration now creates an auditable customer receipt bridge linked by `cheque_id`.
- Outward cheque registration now creates an auditable supplier payment bridge linked by `cheque_id`.
- Both directions allocate the cheque against posted open invoices/bills in FIFO order (oldest document date, then creation time).
- Any amount left after invoice allocation is stored as an unallocated advance on the linked receipt/payment and party advance balance; the cheque stores the remaining amount too.
- Bounced or cancelled cheques reverse their linked allocations, restore invoice/bill paid amounts, reverse the linked advance balance, and mark the receipt/payment cancelled with user, timestamp and reason.
- These operations execute inside the existing cheque API transaction. Existing cheque journals remain the sole general-ledger posting; the bridge rows do not create duplicate journal or cashbook entries.
- Reversal aborts if an invoice/bill or party advance cannot be safely restored, so the enclosing transaction rolls back.

## Database
Apply migration `049_cheque_invoice_fifo_allocation.sql` after migrations 001–048. Fresh installations also receive the added columns from `schema.sql`.

## Validation
`npm run validate:consolidated` completed successfully, including STEP139 and STEP140 source-level checks. STEP140 targeted checks: 11/11 passed. ZIP integrity is checked separately.

## Not yet verified
No live PostgreSQL database was connected, so migration execution and transactional integration tests have not been run. Next.js production build was not run. Before live use, test inward/outward cheque registration, partial FIFO allocation, full advance, bounce, cancellation, duplicate requests, and concurrent allocation against a disposable PostgreSQL database.
