# Step 55 — Stock quantity precision validation

- Stock transfers now reject line quantities with more than four decimal places, matching `warehouse_stock` and `stock_ledger` NUMERIC(15,4).
- Duplicate product lines are combined only when the combined quantity also remains within four decimal places.
- Stock adjustments validate quantity and entered unit cost to at most four decimal places before starting database writes.
- The approved screen designs were not changed.

Validation performed: source-level assertions and ZIP integrity check. A full Next.js build and live PostgreSQL/concurrency test remain pending because dependencies and a configured database are not available in this environment.
