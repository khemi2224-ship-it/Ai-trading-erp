# Step 28 — Bank Reconciliation

Added a Bank Reconciliation module using the existing `cash_bank_transactions.is_reconciled` and `reconciled_at` fields; no database migration is required.

The user selects an active bank account, statement date range, statement opening and closing balances, then selects unreconciled ERP bank transactions. The API validates that every selected transaction belongs to the selected bank account and period, prevents already-reconciled items from being selected again, calculates the selected net movement, and only finalizes when opening balance plus selected movements equals the entered statement closing balance within PKR 0.01. Selected transactions are marked reconciled with the statement end date inside a database transaction.

Cash accounts are excluded. Existing reconciled entries are displayed but cannot be selected again.

## Important limitations
- This is a manual statement-to-ledger matching workflow; it does not import bank statement files or automatically match by cheque/reference.
- It marks selected ERP transactions reconciled; it does not create missing bank fees, interest, or other adjustment transactions. Those must be entered through the appropriate accounting workflow before reconciliation.
- Production build and live PostgreSQL integration testing have not been run in this environment. Verify the route against the actual deployed schema and permission setup before using on live accounts.
