# STEP145 — Cash/Bank transaction-to-General-Ledger reconciliation

## Change
Expanded the read-only Cash/Bank reconciliation endpoint so it checks each cash/bank transaction against its referenced posted journal and the exact GL account linked to that Cash/Bank account.

## New diagnostics
- Transaction references with no journal ID.
- References to missing, cancelled, reversed, or otherwise non-POSTED journals.
- Posted journals with no line on the Cash/Bank account's linked GL account.
- Amount or debit/credit-side mismatches between the transaction's signed movement and the matching posted journal lines.
- Unknown Cash/Bank transaction types that would otherwise be silently excluded from book movement totals.

The endpoint reports per-account issue codes and aggregate counters. It remains read-only: no balances, journals, or transactions are changed automatically. Existing opening-balance, current-balance, Cash Book-to-GL and stored-balance comparisons remain in place.

## Validation
Run `npm run validate:step145` and `npm run validate:consolidated`.

## Scope and limitations
These are source-level checks only. A live PostgreSQL fixture test, migration-backed data audit, and Next.js production build are still required before production use. This step does not automatically repair accounting differences.
