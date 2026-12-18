# STEP113 — Stock Ledger Running Balance Audit

## Added
- Read-only API: `GET /api/inventory/ledger-audit`.
- Requires `inventory:view` permission.
- Reconstructs running quantity separately for each product, warehouse, and stock class (saleable vs damaged).
- Compares reconstructed posting-order quantity with each ledger row's stored `balance_after`.
- Flags transaction dates that move backwards relative to earlier posted movements (`BACKDATED_MOVEMENT`).
- Supports optional `productId`, `warehouseId`, `from`, and `to` filters; date filters limit displayed rows only, while the running balance is reconstructed from the full ledger history.
- Returns mismatch, backdated, and OK counts; result cap is 5,000 and `truncated` is disclosed.

## Important interpretation
`balance_after` is a posting-time snapshot. Therefore the running balance is reconstructed in `created_at, id` order, while `tx_date` is audited separately for backdating. If multiple same-product/same-warehouse/same-stock-class rows share an identical `created_at`, UUID ordering is deterministic but may not reflect their exact insert order; such edge cases require a dedicated monotonic ledger sequence to prove insertion order. This API is an audit report and does not alter stock or ledger records.

## Validation
Run `npm run validate:step113` and `npm run validate:consolidated`.
