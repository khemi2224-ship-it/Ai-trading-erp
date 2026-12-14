# Step 31 — Customer & Supplier Ageing

- Adds a date-filtered ageing API and screen for customer receivables and supplier payables.
- Shows document date, age in days, last allocated receipt/payment date, outstanding balance and 0–30 / 31–60 / 61–90 / over-90 day buckets.
- Supports Both, Customers, and Suppliers filters; fully paid/cancelled documents are excluded.
- Uses the existing `credited_amount` outstanding field and active FIFO allocation records for last-payment dates. No database migration is required.

## Important verification notes
The module requires the existing `REPORTS:view` permission. It uses existing sales/purchase invoice and payment allocation tables. Opening balances that are not represented by invoice/bill documents are not included in the document ageing grid. Full production build and live PostgreSQL integration tests remain required before production use.
