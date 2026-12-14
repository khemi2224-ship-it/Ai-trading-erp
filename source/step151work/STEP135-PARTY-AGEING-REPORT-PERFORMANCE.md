# STEP135 — Customer/Vendor Ageing & Reconciliation Report Performance

## Change
Added eight idempotent PostgreSQL indexes for the hot paths used by customer/vendor ageing and party-to-General-Ledger reconciliation:
- Posted sales and purchase returns by original document and return date.
- Active customer/vendor payment allocations by invoice/bill and payment source.
- Posted customer receipts and vendor payments by date.
- Posted journal entries by date.
- Customer/vendor journal lines by party, control account and journal.

The same index definitions are included in `schema.sql` for fresh installations and migration `046_party_ageing_reconciliation_indexes.sql` for existing installations. No accounting values or historical records are changed.

## Validation
Run `npm run validate:step135` and `npm run validate:consolidated`.
The validator checks all eight index definitions, schema parity, as-of date filters, and inclusion in the consolidated suite.

## Deployment note
The indexes are not active on an existing database until migration 046 is applied with `npm run db:migrate`. PostgreSQL execution and query-plan improvements require a connected test/production database and have not been claimed here.
