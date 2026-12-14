# STEP101 — Purchase Return Invoice-Header Valuation Audit

## Defect fixed
The purchase-return item-list API selected `net_amount` and `gross_amount` from `purchase_invoice_items`. The schema stores these invoice-level amounts on `purchase_invoices`; the item table has `gross_amount` only and no `net_amount`. This made the purchase-return screen's item-list query fail at runtime.

## Correction
The item-list query now selects `pi.net_amount` and `pi.gross_amount` from the joined purchase invoice header while retaining the item quantity and rate from `purchase_invoice_items`. The UI therefore receives the invoice discount factor it already uses to estimate the return value.

## Preserved controls
- Return quantity cannot exceed the remaining quantity purchased on the original invoice.
- Return value remains limited by the original invoice's remaining creditable net balance.
- Return inventory valuation continues to use the current moving-average cost, with price variance posted separately.
- Stock ledger, warehouse quantity update, supplier credit, and journal posting remain inside the same database transaction.

## Validation boundary
The STEP101 validator checks source/schema/UI consistency and retained posting guards. It is a static regression check; it does not replace a live PostgreSQL integration test or production build.
