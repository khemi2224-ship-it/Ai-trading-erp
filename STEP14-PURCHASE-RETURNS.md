# Step 14 — Purchase Returns

Added a supplier purchase-return workflow based on the Step 13 Purchase Invoice project.

## Included
- Select a posted original purchase invoice and its supplier/warehouse.
- Show only products on that bill and calculate quantities already returned.
- Reject quantities above the unreturned original purchase quantity.
- Reject returns above currently available saleable stock in the original warehouse.
- Generate a Purchase Return number from the existing `PURCHASE_RETURN` sequence.
- Reduce warehouse saleable stock and write a negative `PURCHASE_RETURN_OUT` stock-ledger movement.
- Create purchase-return header and item records.
- Debit Accounts Payable for supplier credit and credit Inventory at current average carrying cost.
- Post the difference to the new `5300` Purchase Return Price Variance account.
- Display recent posted purchase returns in the ERP screen.

## Setup
Run migration `migrations/008_purchase_return_variance.sql` after the existing schema/migrations. The `PURCHASE_RETURN` document sequence already exists in `schema.sql`.

## Important limitations / validation
- Return posting reduces supplier payable; it does not issue cash or bank refund. Vendor payment/receipt adjustment is a separate workflow.
- Return quantity is capped by the original bill and currently available saleable stock in its warehouse.
- This step has not been run against a live PostgreSQL database. Production build and end-to-end accounting tests remain required before live use.
