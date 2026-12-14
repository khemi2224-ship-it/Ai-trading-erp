# Step 58 — Module Route Registry Fix

## Change
- Registered `advance-adjustments` in the module page registry so the existing sidebar item resolves to its implemented `AdvanceAdjustmentsManager` screen.
- Registered `salesman-settlements` in the module page registry so the existing sidebar item resolves to its implemented `SalesmanSettlementManager` screen.
- Added descriptions only; no screen layout, approved design artwork, database schema, API behavior, or accounting logic was changed.

## Source checks
- Both sidebar module slugs have matching page registry entries.
- Both slugs are connected to their existing manager components.
- Existing sidebar destinations remain unchanged.

## Validation limits
- Static source checks only. Production build and live PostgreSQL/end-to-end tests remain pending because dependencies/database are not configured in this working copy.
