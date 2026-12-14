# Step 37 — Supplier Payment: Multiple Bill Manual Allocation

## Included
- Supplier payment screen now offers FIFO or Manual allocation mode.
- Manual mode lists outstanding posted purchase bills for the selected supplier.
- User can select multiple bills and enter a separate allocation amount for each.
- The payment service locks and rechecks each selected bill inside the database transaction.
- Rejects empty manual selections, duplicate bill IDs, bills belonging to another supplier, non-posted bills, zero/negative amounts, allocations above bill due, and aggregate allocations above the payment amount.
- Any unallocated remainder remains a supplier advance, using the existing accounting flow.
- Existing FIFO and optional specific-bill behavior remain available.

## Database
No schema migration is required. Existing `vendor_payment_allocations.allocation_method` supports `SPECIFIC_BILL`; manual per-bill entries use that existing value. Each payment has its own allocation rows.

## Verification / limitations
- ZIP integrity is checked after packaging.
- Full Next.js build, TypeScript check, and live PostgreSQL transaction/accounting tests have not been completed in this environment. Do not treat this package as production-certified until those tests pass.
- Cheque payment remains disabled in this payment path and must continue through the cheque register workflow.
