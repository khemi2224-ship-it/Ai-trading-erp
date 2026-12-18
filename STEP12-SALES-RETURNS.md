# Step 12 — Sales Returns

Implemented a protected Sales Returns screen and `/api/sales-returns` transactional endpoint.

## Included
- Select a posted original sales invoice; customer and warehouse are inherited from that invoice.
- Return only products present on the original invoice.
- Remaining returnable quantity is calculated from sold quantity less all previously posted returns; duplicate product lines are consolidated and original multi-line rates/costs are quantity-weighted.
- Return date validation rejects impossible calendar dates.
- Select returned condition as saleable or damaged. Saleable quantity returns to `warehouse_stock.qty_saleable`; damaged quantity returns to `qty_damaged`.
- Creates sales return header and lines, stock ledger movement, and a balanced journal in one database transaction.
- Posts debit to Sales Returns & Allowances (4020), credit to the customer receivable control (1100), and reverses inventory/COGS at the original invoice cost. Damaged goods are placed in the damaged-stock asset account (1210).
- Customer is credited in the customer ledger; this workflow does not issue a cash refund.
- Recent return register is displayed on the screen.

## Limitations / validation
- Returns are posted immediately by a user with `SALES_RETURNS` create permission; a separate draft/approval workflow is not yet implemented.
- Returns create customer credit; applying that credit to invoices or issuing a cash refund is a separate workflow.
- This environment has no configured PostgreSQL test database and dependencies are incomplete, so database integration tests and production build remain unverified. Test with a disposable database before using live records.
