# STEP120 — ERP Functional Coverage Audit

## Purpose
A source-level coverage audit of the AI TRADING ERP package. This step checks that the main operational and accounting modules are connected to their manager screens and API routes, and that key business safeguards have dedicated static validators.

## Coverage confirmed by source inspection
- Masters: Customers, Vendors, Order Bookers, Salesmen and Vehicles.
- Trading: Sales, Sales Returns, Purchases and Purchase Returns.
- Inventory: Inventory, Stock Operations, stock valuation and damage write-off reconciliation.
- Collections and payments: Customer Receipts, Vendor Payments, Cash & Bank, Cash Book and Cheques.
- Accounting: Expenses, Journal Vouchers, Chart of Accounts/General Ledger, Trial Balance and Balance Sheet.
- Reports: Ageing, DSR, Profit & Loss, Reports Hub and Reconciliation Audit Dashboard.
- Administration: Company Settings and User Management.

## Existing safeguard coverage referenced
The existing validators cover sales/purchase return ceilings and discount valuation, FIFO allocations and date validation, cheque status and duplicate protection, cash/bank reconciliation safeguards, inventory valuation and movement locks, salesman settlement return/damage integration, and read-only reconciliation reports.

## Important limitations
- This is a static source/route/validator coverage audit, not proof that every workflow succeeds against a live PostgreSQL database.
- The package has no installed `node_modules` in this environment; production build and browser-based end-to-end tests were not run.
- Permissions, database constraints, real printer/PDF output, QR payment settlement, backup restore, and concurrent multi-user behavior still require staging/live-environment testing.
- A module being routed does not certify every edge case or user-interface flow as complete. Review the existing module-specific notes and validators before production use.
- No customer, stock, cash or accounting data was modified by this audit.

## Validation
Run `npm run validate:step120` for the 32 source-level checks. Run `npm run validate:consolidated` for the existing STEP85–STEP119 regression suite plus STEP120.
