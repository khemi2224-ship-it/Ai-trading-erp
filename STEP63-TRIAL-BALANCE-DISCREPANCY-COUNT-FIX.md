# Step 63 — Trial Balance Discrepancy Count Fix

- Corrected the Trial Balance voucher reconciliation query to calculate the total number of unbalanced POSTED vouchers before applying the 100-row display limit.
- `unbalancedVoucherCount` now reports the true total; `unbalancedVoucherRowsReturned` reports the number of detail rows returned (maximum 100).
- The Trial Balance `balanced` flag now uses the true discrepancy count, so a discrepancy beyond the displayed first 100 cannot be hidden.
- The screen explicitly displays how many discrepancy rows are shown out of the true total.
- Existing approved screen styling and branding are unchanged.

Validation: source-level assertions and ZIP integrity checks. Production build and live PostgreSQL integration tests remain pending.
