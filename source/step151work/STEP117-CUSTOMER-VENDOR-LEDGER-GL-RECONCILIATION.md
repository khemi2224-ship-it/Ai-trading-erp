# STEP117 — Customer & Vendor Ledger / General Ledger Reconciliation

Added a read-only endpoint at `GET /api/party-ledger/reconciliation`.

- Permission: `general-ledger:view`.
- Filters: optional `asOf=YYYY-MM-DD` and `party=BOTH|CUSTOMERS|VENDORS`.
- Customer subledger balance: master opening balance plus posted invoice outstanding amounts, reduced by posted returns and active posted receipt allocations.
- Vendor subledger balance: master opening balance plus posted purchase-bill outstanding amounts, reduced by posted purchase returns and active posted payment allocations.
- General Ledger control balances use party-tagged posted journal lines for customer control account `1100` and vendor control account `2010`.
- Reports party-wise differences, source documents without journal links, opening-balance review flags, and summary totals.
- This endpoint does not write or repair records. Opening balances are flagged for review because their corresponding opening journal must be confirmed independently.
- Returns and allocations are evaluated as of the selected date; only posted source documents and posted journal entries are included.

Validation: `npm run validate:step117`; included in `validate:consolidated`.
