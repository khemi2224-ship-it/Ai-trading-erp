# Step 33 — Daily Sales Report (DSR) screen

- Added the DSR report screen with sale-date and Order Booker filters.
- Loads the existing protected `/api/reports/dsr` endpoint and Order Booker master.
- Displays each party under its Order Booker, with sale, return stock, damage, discount and net total.
- Return, damage and discount are visibly shown as deductions; per-booker totals and the overall total are shown.
- Selecting All Order Bookers displays the full date total; selecting one booker filters the report.

## Existing report logic
The existing report service is reused without changing its accounting query. It associates posted returns and damage dated on the selected report date with the original invoice and calculates net as sale less return, damage and discount.

## Verification
TypeScript syntax parsing and ZIP integrity are checked. A full Next.js production build and live PostgreSQL integration test have not been run in this environment.
