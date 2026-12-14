# STEP105 — Deterministic Inventory Product Lock Order

## Scope

Purchase and sales posting both lock all selected product master rows before they calculate weighted-average inventory cost, capture sale-time COGS, or update warehouse stock.

## Change

The selected-product locking queries now use `ORDER BY id FOR UPDATE` in both APIs. PostgreSQL therefore acquires those product row locks in a consistent UUID order even when users submit the same products in different line orders. Invoice line ordering and user-visible invoice content are unchanged.

The STEP104 regression assertion was updated to recognize the stricter deterministic lock order. The STEP104 transfer lock behavior and all prior validations remain in place.

## Validation

- STEP105 focused static checks: 12/12 passed.
- Consolidated validators STEP85–STEP105: passed.
- These are static source checks; no live PostgreSQL concurrency/deadlock test or production build was run in this environment.
