# STEP104 — Stock Operation Valuation Locking

## Changes
- Stock transfers now lock each product master row before reading `avg_cost_rate`, so the transferred value uses a serialized average-cost snapshot relative to purchases and opening-stock updates.
- Multi-product transfer locks are acquired in deterministic product-ID order to reduce deadlock risk between concurrent transfers submitted with different item orders.
- Stock adjustments now lock the product row before reading average cost, matching the purchase and opening-stock valuation lock pattern.
- Existing stock quantities, currency rounding, transaction boundaries, and user-facing workflow are unchanged.

## Validation
- `scripts/validate-step104.cjs` checks the locking and valuation invariants.
- `npm run validate:consolidated` runs the historical consolidated static validators through STEP104.
- These are source/static checks; they do not replace a live PostgreSQL concurrency test or a production build.
