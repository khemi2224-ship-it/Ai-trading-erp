# STEP102 — Purchase Return Precision and Atomicity Hardening

## Changes
- Purchase-return quantities now follow the ERP's four-decimal quantity precision, including after duplicate product rows are combined.
- Purchase-return gross value, discounted return value, inventory cost, and price variance use a consistent two-decimal money-rounding helper.
- The original purchase invoice credit update must affect exactly one row; otherwise the transaction fails and rolls back rather than silently continuing.
- Existing original-invoice quantity ceiling, remaining-credit ceiling, stock availability, stock-ledger, and journal checks remain in place.

## Validation
Run `npm run validate:step102` and `npm run validate:consolidated`.

## Scope and limitations
Static source validation only. A live PostgreSQL integration test and production build have not been run in this environment.
