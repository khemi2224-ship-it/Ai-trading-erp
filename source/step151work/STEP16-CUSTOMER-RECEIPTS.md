# Step 16 — Customer Receipts

Added a customer receipt workflow using the existing `customerReceipt.service.ts` accounting service.

## Included
- Customer receipt entry screen and recent receipt register.
- Cash or bank account selection; the API derives the payment method from the selected account and rejects unsupported methods.
- Optional specific sales invoice allocation, followed by FIFO allocation to oldest outstanding invoices.
- Remaining amount recorded as customer advance.
- Customer advance and cash/bank balance updates, journal posting, and cash/bank transaction record.
- Customer must be active; selected cash/bank account must be active and its account type must match the selected method.
- Permission checks use SALES view/create.

## Important limitations
- Cheque receipts are not enabled; they must wait for the cheque register workflow.
- This archive has not been verified with a production Next.js build or live PostgreSQL integration test. Apply the existing project migrations/schema before testing in a disposable database; do not use live books until end-to-end posting and rollback tests pass.
