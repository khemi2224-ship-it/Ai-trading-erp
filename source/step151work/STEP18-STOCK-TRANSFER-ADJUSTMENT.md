# Step 18 — Stock Transfer & Adjustment

## Included
- New Stock Transfer & Adjustment screen and API.
- Multi-product transfer between two different active warehouses.
- Source warehouse saleable stock is locked and checked before transfer; insufficient stock blocks the whole transaction.
- Transfer creates a header, item rows, and paired TRANSFER_OUT / TRANSFER_IN stock-ledger entries in one database transaction.
- Stock adjustment supports IN and OUT, requires a reason, and blocks OUT quantities above available saleable stock.
- Adjustment creates a stock_adjustments record and matching stock-ledger movement.
- Both operations use the existing document_sequences table for unique document numbers.
- Recent transfer and adjustment registers are shown on screen.

## Important limits
- This step changes saleable stock only; damaged-stock transfers/adjustments are not included.
- Adjustments do not create a general-ledger journal entry yet. Approval workflow and reversal/cancellation are not implemented.
- Run the existing schema and migrations first. Production build and PostgreSQL integration tests remain required before live use.
