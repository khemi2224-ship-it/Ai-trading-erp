# STEP106 — Stock Adjustment IN Weighted Average Cost

## Finding

Stock Adjustment IN increased warehouse saleable quantity and wrote a stock-ledger cost, but it left `products.avg_cost_rate` unchanged. That meant future sales and stock movements could value the added stock using a stale average cost.

## Change

- While holding the product row lock, Adjustment IN now reads the existing global quantity across all warehouses (saleable plus damaged).
- It calculates the new weighted average using the adjustment quantity and the adjustment's recorded unit cost.
- The product average cost is updated in the same transaction as the warehouse balance, adjustment document, and stock-ledger entry.
- Adjustment OUT does not change average cost.
- The API response includes the resulting average cost for Adjustment IN.

## Validation

- STEP106 focused static checks: 12/12 passed.
- Consolidated validators STEP85–STEP106: passed.
- These checks inspect source structure; they do not replace live PostgreSQL transaction tests or production build verification.
