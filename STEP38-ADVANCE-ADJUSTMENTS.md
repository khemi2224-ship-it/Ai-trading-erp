# Step 38 — Customer & Supplier Advance Adjustments

## Included
- New **Advance Adjustments** screen, linked in the ERP sidebar.
- Select Customer Advance or Supplier Advance.
- Shows only parties with an existing positive advance and their open posted invoices/bills.
- Enter separate amounts against multiple selected invoices/bills.
- Server re-checks party ownership, invoice status, current outstanding balance, duplicate invoice selections, and available advance inside a database transaction.
- Reduces the party's advance balance and the selected invoice/bill balances.
- Posts a balanced journal entry without creating any cash/bank transaction:
  - Customer: Dr Customer Advances (2100), Cr Accounts Receivable (1100).
  - Supplier: Dr Accounts Payable (2010), Cr Vendor Advances Paid (1300).
- Stores adjustment header and invoice allocations in dedicated tables; includes recent adjustment history.

## Database
Apply `migrations/038_advance_adjustments.sql` to the existing database before using the screen. It creates `advance_adjustments` and `advance_adjustment_allocations`, and registers the AA document sequence. Existing data is not deleted or rewritten.

## Important validation status
ZIP integrity was checked. Full Next.js production build, live PostgreSQL migration run, permission testing, and end-to-end accounting reconciliation have not been completed in this environment. Test first on a database backup/staging copy. The migration is additive.
