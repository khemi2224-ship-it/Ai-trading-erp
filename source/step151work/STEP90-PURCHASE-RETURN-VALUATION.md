# STEP90 — Purchase return valuation safety

## Finding and fix
Purchase return valuation prorated the original invoice discount, but used a minimum denominator of 0.01. That could conceal invalid/corrupted invoice totals and produce an incorrect supplier credit.

The return transaction now validates that original invoice gross is finite and greater than zero, and net is finite, non-negative, and no greater than gross. It then applies the exact net-to-gross ratio.

## Verification limits
- Added ten static checks in `validate:step90`.
- No database schema change.
- No live PostgreSQL or production build test was possible in this environment.
