# Step 36 — Customer Receipt Manual Multi-Invoice Allocation

## What changed
- Customer Receipt now offers FIFO or Manual allocation mode.
- Manual mode lists all outstanding posted invoices for the selected customer and accepts an allocation amount per invoice.
- A receipt can be split across multiple invoices. The unallocated remainder is recorded as customer advance, consistent with the existing receipt workflow.
- Server-side validation rejects duplicate invoice selections, invoices belonging to another customer, non-posted invoices, allocations above an invoice's current due, and allocations above the receipt total.
- Invoice balances, allocation rows, advance balance, cash/bank balance, and journal posting remain inside the existing database transaction.

## Database migration
Run `migrations/036_customer_receipt_manual_allocation.sql` against the ERP database before using Manual mode. It extends the allocation-method check constraint to include `MANUAL`.

## Important limitations
- This step changes customer receipts only; vendor payment multi-bill allocation is not included.
- Cash/Bank receipts only; cheque receipt flow remains disabled in this existing module.
- Application build, live PostgreSQL migration, and end-to-end accounting tests have not been run in this environment. ZIP integrity is checked separately; that is not a production-readiness claim.
