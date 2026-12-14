# Step 34 — Salesman Delivery Settlement

Adds a Salesman Settlement screen and API to reconcile posted sales invoices assigned to a salesman and vehicle. Each settlement records collected cash, returned goods and damaged goods by invoice, calculates the expected collection, and derives shortage or extra collection. New settlements remain PENDING until an authorized approver approves them.

## Accounting behavior
- Approval posts collected money into the selected active Cash/Bank account.
- Shortage is debited to the Salesman Settlement Account with the salesman party ledger and credited to the shortage recovery control account.
- Extra collection is credited to the salesman party ledger and offset to the configured extra-collection clearing expense account.
- No Customer ledger or Customer invoice paid amount is updated by settlement approval.
- The approval is transactional and creates a journal, Cash/Bank transaction and audit record.

## Files
- `src/app/api/salesman-settlements/route.ts`
- `src/components/SalesmanSettlementManager.tsx`
- `src/app/(erp)/[module]/page.tsx`
- `src/app/(erp)/layout.tsx`

## Important validation
The settlement is a reconciliation of delivery and collections, not a second customer receipt. Customer receipts remain separately posted through Customer Receipts. Before production use, run the complete dependency install, TypeScript check, production build, and database integration tests against a restored test database. Confirm Chart of Accounts codes `1150`, `4100`, and `5200` are present and correctly classified in the deployed database.
