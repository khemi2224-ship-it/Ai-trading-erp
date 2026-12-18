# API Route Mode-Readiness Inventory — STEP3113–3122

- Route files: 48
- Exported HTTP handlers: 82
- Public auth lifecycle routes excluded from business mode switching: 2
- Private route files: 46
- Private routes with an explicit session/permission helper call: 46
- Private routes without a visible session/permission helper call: 0
- Direct pool.query/connect call sites in route files: 125
- Routes using an authorized DB mode wrapper: 45

## Private routes without a visible auth helper
- None

## Public auth lifecycle routes
- src/app/api/auth/login/route.ts: POST
- src/app/api/auth/logout/route.ts: POST

## Route-by-route inventory
- src/app/api/activity-history/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/activity-history/summary/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/advance-adjustments/route.ts | GET, POST | auth-helper=yes | direct-db-calls=5
- src/app/api/ageing/route.ts | GET | auth-helper=yes | direct-db-calls=2
- src/app/api/audit-exceptions/reviews/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=4
- src/app/api/auth/login/route.ts | POST | auth-helper=no | direct-db-calls=0
- src/app/api/auth/logout/route.ts | POST | auth-helper=no | direct-db-calls=0
- src/app/api/balance-sheet/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/bank-reconciliation/[id]/reopen/route.ts | POST | auth-helper=yes | direct-db-calls=1
- src/app/api/bank-reconciliation/route.ts | GET, POST | auth-helper=yes | direct-db-calls=5
- src/app/api/cash-adjustments/route.ts | GET, POST | auth-helper=yes | direct-db-calls=5
- src/app/api/cash-bank/reconciliation/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/cash-bank/route.ts | GET | auth-helper=yes | direct-db-calls=2
- src/app/api/cash-book/route.ts | GET | auth-helper=yes | direct-db-calls=3
- src/app/api/cheques/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=7
- src/app/api/customer-receipts/[id]/reverse/route.ts | POST | auth-helper=yes | direct-db-calls=0
- src/app/api/customer-receipts/route.ts | GET, POST | auth-helper=yes | direct-db-calls=4
- src/app/api/customers/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=3
- src/app/api/daily-cash-closing/route.ts | GET, POST | auth-helper=yes | direct-db-calls=4
- src/app/api/damage-stock/reconciliation/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/damage-stock/route.ts | GET, POST | auth-helper=yes | direct-db-calls=3
- src/app/api/expenses/route.ts | GET, POST | auth-helper=yes | direct-db-calls=4
- src/app/api/general-ledger/route.ts | GET, POST | auth-helper=yes | direct-db-calls=6
- src/app/api/inventory/accounting-reconciliation/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/inventory/ledger-audit/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/inventory/opening-stock-audit/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/inventory/reconciliation/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/inventory/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=8
- src/app/api/journal-vouchers/route.ts | GET, POST | auth-helper=yes | direct-db-calls=3
- src/app/api/party-ledger/reconciliation/route.ts | GET | auth-helper=yes | direct-db-calls=1
- src/app/api/purchase-returns/route.ts | GET, POST | auth-helper=yes | direct-db-calls=3
- src/app/api/purchases/route.ts | GET, POST | auth-helper=yes | direct-db-calls=5
- src/app/api/reports/ageing/route.ts | GET | auth-helper=yes | direct-db-calls=0
- src/app/api/reports/dsr/route.ts | GET | auth-helper=yes | direct-db-calls=0
- src/app/api/reports/profit-loss/route.ts | GET | auth-helper=yes | direct-db-calls=0
- src/app/api/sales-returns/route.ts | GET, POST | auth-helper=yes | direct-db-calls=3
- src/app/api/sales/route.ts | GET, POST | auth-helper=yes | direct-db-calls=8
- src/app/api/salesman-settlements/route.ts | GET, POST | auth-helper=yes | direct-db-calls=4
- src/app/api/settings/company/route.ts | GET, PATCH | auth-helper=yes | direct-db-calls=2
- src/app/api/settings/database-mode/route.ts | GET, POST | auth-helper=yes | direct-db-calls=0
- src/app/api/staff/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=2
- src/app/api/stock-operations/route.ts | GET, POST | auth-helper=yes | direct-db-calls=4
- src/app/api/trial-balance/route.ts | GET | auth-helper=yes | direct-db-calls=2
- src/app/api/users/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=3
- src/app/api/vehicles/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=3
- src/app/api/vendor-payments/[id]/reverse/route.ts | POST | auth-helper=yes | direct-db-calls=0
- src/app/api/vendor-payments/route.ts | GET, POST | auth-helper=yes | direct-db-calls=4
- src/app/api/vendors/route.ts | GET, POST, PATCH | auth-helper=yes | direct-db-calls=3

## Safety conclusion
This inventory is static source analysis only and does not activate Test Mode. The 45 business routes now use the signed request-mode wrapper; login/logout remain on LIVE, and the separately protected Super Admin mode-control endpoint is intentionally not wrapped. Runtime database isolation is not yet accepted. Identity/permission reads remain pinned to LIVE; Test Mode requires a separate verified TEST database and cross-mode acceptance.
