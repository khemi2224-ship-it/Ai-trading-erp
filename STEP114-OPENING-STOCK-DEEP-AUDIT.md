# STEP114 — Opening Stock Deep Audit

## Added
- Read-only API: `GET /api/inventory/opening-stock-audit`.
- Requires `inventory:view` permission.
- Supports product, warehouse, and transaction-date filters.
- Checks opening rows for non-positive quantities, unexpected damaged-stock classification, source-type mismatch, and total-cost arithmetic differences.
- Detects operational movements posted before an opening-stock row and multiple opening rows for the same product/warehouse.
- Returns row-level flags, summary counts, and a 5,000-row cap/truncation indicator.

## Interpretation
- Multiple opening entries and opening rows posted after operational movements are review warnings, not automatic proof of incorrect data; legitimate corrections or late data entry may explain them.
- This audit does not rewrite stock, ledger, or accounting data.
- Existing STEP112 lifetime reconciliation and STEP113 posting-order audit remain included.

## Validation
Run `npm run validate:step114` and `npm run validate:consolidated`.
