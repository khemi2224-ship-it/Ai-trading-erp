# Step 13 — Purchase Invoice Entry and Posting

Added a Purchase Invoice screen at `/purchases` and protected `/api/purchases` endpoint.

## Included
- Required supplier and warehouse selection.
- Multiple product lines with quantity and editable purchase rate, line totals, gross, manual discount, net, amount paid and remaining supplier due.
- Cash/Bank account required when a payment is made; fully credit purchases need no cash/bank account.
- Transactional posting of purchase header and items, vendor payable journal, cash/bank payment transaction and balance reduction, warehouse stock increase and stock ledger movement.
- Weighted average product cost updated after each purchase line; duplicate product rows are rejected so the average cost calculation cannot double-count stale product cost.
- Purchase number generated from `PURCHASE_INVOICE` document sequence; recent 100 posted purchases displayed.

## Accounting
- Inventory (1200) debited by net purchase amount.
- Paid amount credited to selected cash/bank GL account.
- Remaining balance credited to Accounts Payable (2010) with vendor party reference.
- Cash/bank balance reduced and corresponding payment transaction saved.

## Limitations and verification
- Uses existing `purchase_invoices`, `purchase_invoice_items`, `warehouse_stock`, `stock_ledger`, `cash_bank_transactions`, and Chart of Accounts schema; no migration added.
- Assumes base schema and document sequence are applied and Chart of Accounts / cash-bank accounts / products / units / warehouses are seeded.
- This environment has no configured PostgreSQL test database and dependencies are incomplete; production build and database integration tests remain outstanding. Test with a separate database before live use.
- Purchase returns, supplier payment allocation/FIFO, cheque issuance lifecycle, and purchase cancellation/reversal remain separate workflows.
