# AI TRADING ERP — Approved Reference Requirements (Walkthrough)

Status: requirements capture only; not a claim that features are implemented.
Branch: feature/approved-reference-requirements

## Ordering / implementation principles
- Keep existing modules and arrange them in approved reference-software order; do not duplicate or remove existing working modules.
- Finalize data-entry screens and posting/data structure before building reports from those data.
- Preserve the approved invoice design exactly; no unapproved visual redesign.
- Place form fields in the same upper/lower and left/right positions as supplied reference screenshots where available.
- Global report expectation: print/direct-print and PDF export, preview and A4 layout as applicable (user flagged Direct Print missing).
- Launcher reliability is a separate validation gate; UI/module changes alone do not guarantee a clean launcher.

## Modules / decisions captured
### Accounts
- Chart of Accounts and account ledger structure required.
- Journal, Payment and Receipt vouchers captured; Payment is outgoing cash/bank, Receipt is incoming cash/bank.
- Balance Sheet and Trial Balance were reviewed (some report options skipped).
- Profit/Loss Summary required with opening balance, closing amount, sales, purchases, expenses and stock movement/opening-closing detail.
- All Cheque List: cleared, uncleared, returned, all; cheque number, dates, clear/return flags, remarks.
- Daily Transaction Summary, PL Comparison, PL Summary Tree, Trial Balance Periodic, Trial Balance Tree: skipped.

### Customers
- Customer master/simple create and Customer Center (records, DR/Credit/net balance, customer ledger) required.
- Sales Voucher list and Sales Return Voucher list required.
- Customer Rate, Bill Summary, Receipt Voucher Bill Wise, Sales Orders, Salesmen Commission, Update Commission: skipped.

### Vendors
- Vendor module mirrors Customer functionality, but Vendor accounts are CR nature; Customer accounts are DR nature.

### Inventory
- Item master/Create New Item Simple required.
- Inventory Center: item master inventory view; retain registered items when stock quantity is zero.
- Inventory Adjustment required for physical stock shortage/excess corrections (shortage OUT, surplus IN).
- Inter-Warehouse Stock Transfer required; transfer between warehouses and update stock on both sides.
- Inventory Unit required, including units shown in reference (Pcs, Kgs, Bag 55/50/49/40/30 Kgs).
- Warehouse master and per-warehouse stock balances/reporting required.
- Daily Production and Formulation: HOLD for future.
- Inventory Journal Entries, Update Cost, Update Item: skipped/hold as captured.

### Setup
- Data Lock required to lock data through a date, with password control.
- Error List HOLD (user deferred it).
- Area was marked useful during review; confirm before implementation.
- General SMS/WhatsApp, Login History, SMS/WhatsApp Settings, Transport: HOLD per user.

### Tools
- Company, User Rights, Users List required.
- Image Gallery and Program List HOLD.
- Quick Link is a shortcut surface for quick navigation; not a business module.

### Payroll
- HOLD; user will decide/add later.

## Sales Voucher Entry — accepted reference fields
1. Voucher Date
2. Customer Name
3. Current Balance
4. Order Ref
5. Salesman Name
6. Contact Name
7. Contact Number
8. Ref. DC Number
9. Area Name
10. Address
11. Remarks
12. Item Name
13. Warehouse
14. Stock
15. Packing
16. Bag Quantity
17. Bag Rate
18. Kgs
19. KG Rate
20. Freight
21. Amount
22. Amount Received in Account
23. Vehicle Number
24. Delivery Rate
25. Delivery Amount
26. Net Amount
27. Received Amount
28. Add More Rows
29. Delete Item Row
30. Save & Print
31. Save & New
32. Save & Close
33. Cancel
34. Delivery Challan (DC)
35. Invoice
36. Edit Voucher
37. Delete Voucher

Rejected by user (exclude): Ship To; Tax Rate %; Tax Amount; Sales Tax Invoice; Bill to Bill; Due in Days; WhatsApp Option.

## Purchase Voucher Entry and reports
- Purchase Voucher Entry details are not fully confirmed in this requirements file; capture from reference screen before implementing.
- Build reports only after Sales/Purchase entry structures and posting are ready.
- Reports walkthrough remains pending.

## Launcher/build validation
- Prior reported launcher issues: missing executable path (ENOENT) and server readiness timeout.
- Previous diagnostic context mentioned Next server exit related to missing next module. Re-check dependencies, packaged server startup/readiness and launcher output before asserting fixed.
- Require fresh clean build/test and launch verification after changes.


## Report/search screen placement clarification (user-confirmed)
- Report navigation names remain in their appropriate left-sidebar category/head.
- For each report and search screen, the report controls belong in the upper/top area of the screen, not as sidebar menu entries.
- Include Date Open and Date Closed (date range) controls at the top for report viewing/searching, alongside relevant report/search filters. This is a shared consistent layout requirement; do not add these date controls as sidebar items.
