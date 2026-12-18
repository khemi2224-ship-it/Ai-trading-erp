# STEP108 — Warehouse-wise Inventory Valuation

- Inventory API now reports separate saleable, damaged, and total stock values using the product weighted-average cost.
- Inventory API now returns per-warehouse saleable/damaged quantities and their respective values, ordered by warehouse name.
- All monetary valuation fields are rounded to two decimal places.
- Existing Profit & Loss behavior remains based on posted journal entries in the selected date range.
- Added a static validator for inventory valuation and related Profit & Loss / damaged-return accounting invariants.

Validation is static source validation; it does not replace a live PostgreSQL integration test or production build.
