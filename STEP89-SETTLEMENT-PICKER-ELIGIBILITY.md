# STEP89 — Salesman settlement picker eligibility

## Change
The salesman settlement invoice picker previously listed posted invoices even when an invoice had already been included in a non-rejected settlement. The POST endpoint correctly rejected a duplicate, but the UI still offered an invoice that could not be saved.

The GET invoice query now excludes invoices already linked to any non-rejected salesman settlement. Rejected settlements do not permanently block an invoice, consistent with the POST validation rule. The existing POST duplicate guard remains the final transactional protection.

## Scope and verification
- No database schema change.
- No change to approved invoice or other screen designs.
- Added `validate:step89` static source checks.
- These checks do not replace PostgreSQL integration tests or a production build.
