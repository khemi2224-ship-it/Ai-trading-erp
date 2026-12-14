# STEP137 — Atomic Customer Receipt & Supplier Payment Reversal

## Implemented
- Added a shared transactional reversal service for customer receipts and supplier payments.
- Added permission-protected `POST /api/customer-receipts/:id/reverse` and `POST /api/vendor-payments/:id/reverse` endpoints using the dedicated `reverse` permission.
- Reversal locks the source document, party, cash/bank account, source cashbook transaction, original journal, allocations, and affected invoice/bill rows.
- Already-cancelled documents, missing/duplicate cashbook source rows, reconciled cashbook transactions, missing/reversed journals, unsafe invoice paid-amount restoration, insufficient customer-receipt cash balance, and insufficient party advance balance are rejected atomically.
- Active allocations are reversed and paid amounts restored; unallocated advances are removed only when the party's current advance balance can support it.
- A balanced opposite journal is posted; the original journal is marked `REVERSED` and linked to the reversal journal.
- Opposite cash/bank movement is recorded and account balance updated.
- Cancellation user, timestamp, and reason are persisted. Existing source documents remain in history.
- Receipt/payment screens now show posted and cancelled history and offer a reasoned reversal action.
- Migration 047 and fresh-install schema add cancellation audit fields.

## Safety notes
- A receipt reversal is refused if the cash/bank account no longer has sufficient balance.
- A reversal is refused if its cashbook transaction has been reconciled; the user must unreconcile it first.
- If a customer/supplier advance has already been consumed, the reversal is refused unless the current advance balance can be restored safely. This avoids corrupting later advance allocations.
- No source document or journal is deleted.

## Verification
- STEP137 source validator checks service, routes, permission gates, UI actions, migration, and schema alignment.
- PostgreSQL integration tests and production build are still required; this source validator does not claim database runtime proof.
