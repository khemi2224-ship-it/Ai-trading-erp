# Step 11 — Sales Invoice Entry and Posting

Added a working sales invoice entry screen at the Sales module and a protected `/api/sales` endpoint.

## Included
- Required Customer, Warehouse, Order Booker, Salesman and Vehicle selections. The three dispatch/booking records are saved on the invoice.
- Multiple product lines with quantity, editable sale rate, calculated line totals, gross, manual discount, net, amount received and remaining customer due.
- Cash/Bank account selection whenever any payment is received; credit-only invoices do not require a cash/bank account.
- Transactional posting: invoice header and lines, customer receivable journal, sales revenue journal, cash/bank receipt and balance update, stock deduction and stock ledger rows are committed together or rolled back together.
- Stock availability is checked per selected warehouse before posting. Inactive master records and products are rejected.
- Invoice number is generated from the SALES_INVOICE document sequence.
- Recent posted invoice register shows customer, Order Booker, Salesman, Vehicle, net, received and due.

## Accounting behaviour
- Received amount is debited to the selected Cash/Bank chart account.
- Unpaid balance is debited to Accounts Receivable (1100) against the selected customer.
- Net invoice amount is credited to Sales Revenue (4000).
- Cost of sold goods is debited to COGS (5000) and credited to saleable Inventory (1200), using each product's current average cost rate.
- A partial receipt is stored as MIXED; a fully unpaid invoice as CREDIT; a fully received invoice as CASH or BANK.

## Important limitations / test requirements
- This is the first sales-posting workflow, not a production sign-off. No database migration is needed for this step because it uses the existing schema.
- It assumes the Chart of Accounts, document sequence, cash/bank accounts, products, units, warehouses, and opening warehouse stock have been correctly seeded.
- Sales return, damage, invoice cancellation/reversal, salesman short/extra settlement, cheque receipt lifecycle, discount authorization workflow, and end-to-end DSR reconciliation remain separate work.
- Validate with a test database and test customer/product/warehouse before using live records. Build and database integration tests have not been run in this environment because project dependencies and a PostgreSQL test database are not installed/configured.
