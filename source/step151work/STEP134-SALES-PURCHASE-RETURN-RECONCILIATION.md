# STEP134 — Sales & Purchase Return Selector Reconciliation

## Issues found
The return-entry GET queries returned one row per invoice line, while the POST handlers aggregate return quantities by product. If the same product appeared on multiple lines of one invoice, the selector could show duplicate product options and repeat the same remaining quantity. This made the displayed remaining quantity ambiguous and could lead users to enter an over-return that the server would later reject.

The Sales Return form also estimated customer credit using the gross selling rate, even though the posting API correctly applies the invoice-level manual discount. The displayed estimate could therefore exceed the actual customer credit. The Purchase Return form showed a gross rate while estimating supplier credit at a discounted amount.

## Changes
- Sales Return selector now aggregates invoice item rows by invoice and product, returning one product row with total sold quantity and weighted gross rate.
- Sales Return selector includes the invoice net-to-gross discount factor. Estimated customer credit and displayed net rate now use the same factor as the posting API.
- Purchase Return selector now aggregates invoice item rows by invoice and product and uses the purchase header's invoice totals.
- Purchase Return UI labels and displays the discounted net rate used for supplier-credit estimation.
- Added STEP134 source-level regression validator and included it in `validate:consolidated`.

## Validation
- STEP134 targeted regression checks: **7/7 passed**.
- Full `npm run validate:consolidated`: completed successfully with exit code 0; all validators in the command passed.
- ZIP archive integrity checked after packaging.

## Limitations
- These are source-level checks, not browser-driven UI tests or PostgreSQL integration tests.
- `npm ci` and a production build have not been completed in this environment. No live company database was connected.
- Test representative invoices with repeated product rows and manual discounts in a separate PostgreSQL test database before live use.
