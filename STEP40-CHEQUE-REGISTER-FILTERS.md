# Step 40 — Cheque Register Filters

- Added status and direction filters to the cheque register.
- Added cheque-date range filters (from/to) with strict date validation and range-order validation.
- Filtering is performed by the API/database, not only in the browser.
- Clear Filters resets all criteria.
- Existing accounting postings and cheque status transitions are unchanged.

## Verification
- Review the SQL parameter binding and UI filter wiring.
- Run the project TypeScript/build checks with dependencies installed and test against PostgreSQL before production use.
