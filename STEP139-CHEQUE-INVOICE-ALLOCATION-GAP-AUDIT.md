# STEP139 — Cheque to Invoice Allocation Gap Audit

## Finding
The cheque register currently posts directly to the customer receivable / vendor payable control account. However, the cheque workflow does not create a `customer_receipts` / `customer_payment_allocations` record for inward cheques, nor a `vendor_payments` / `vendor_payment_allocations` record for outward cheques. The PATCH settlement path updates the bank and cheque clearing accounts but does not update invoice `paid_amount` or the invoice-level allocation tables.

## Business impact
A cheque can appear accounted for in the general ledger while the related invoice remains outstanding in ageing. A bounced or cancelled cheque can restore the party control account without a corresponding invoice-level allocation reversal because no allocation exists. This means cheque lifecycle and invoice ageing are not yet fully reconciled.

## Release decision
Do not describe cheque-to-invoice allocation as implemented and do not use cheque lifecycle for live accounting until the integration is implemented and tested. The next development batch must create traceable receipt/payment records, allocate FIFO or to a selected invoice, maintain unallocated advances, and reverse allocations atomically on bounce/cancellation without duplicating the existing cheque journals or cash/bank movements.

## Verification
`npm run validate:step139` is a source-level gap guard. It confirms the current limitation remains explicitly documented and that the cheque API does not silently claim invoice allocation. PostgreSQL integration tests and production build remain pending.
