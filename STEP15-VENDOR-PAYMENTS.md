# Step 15 — Vendor Payments

## Included
- Supplier payment API and entry screen.
- Cash and bank account selection with available recorded balance.
- Optional specific bill allocation; when omitted, allocation follows oldest purchase date first (FIFO).
- Any amount left after outstanding bills is posted as supplier advance.
- Journal entry and cash/bank transaction are posted in the same database transaction as the payment and allocations.
- Recent posted supplier payment register.

## Important limits
- Cheque method is intentionally not enabled here; the existing vendor payment service rejects cheque payments until the cheque register lifecycle is implemented.
- The screen uses the existing PURCHASE view/create permissions.
- Production build and PostgreSQL integration tests have not been run in this environment. Apply the existing schema and migrations before testing.
