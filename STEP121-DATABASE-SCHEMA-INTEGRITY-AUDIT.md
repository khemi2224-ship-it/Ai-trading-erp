# STEP121 — Database Schema & Referential Integrity Audit

## Scope
Static inspection of `schema.sql` and package migration configuration. This step does not alter business data or run migrations against a live database.

## Checks
- Presence of core company, user, party, staff, inventory, sales, purchase, allocation and accounting tables.
- Every declared `REFERENCES` target resolves to a table defined in the schema.
- Sales dispatch masters, stock ledger, journal lines and allocation relationships.
- Invoice-detail cascade behavior and restrictive journal-line parent deletion.
- Partial unique indexes preventing duplicate active receipt/payment allocations.
- Key stock and sales lookup indexes.
- Fixed-precision monetary/quantity types, positive/non-negative checks and document-number uniqueness.
- Migration and consolidated-validation scripts remain configured.

## Design observations
- `stock_ledger.source_type/source_id`, `journal_entries.source_type/source_id`, and `attachments.entity_type/entity_id` are polymorphic links and therefore cannot be protected by ordinary single-table foreign keys. Their source existence must be enforced by application transactions and reconciliation audits.
- `journal_lines.party_type/party_id` is polymorphic; party ID validity must be enforced by the posting service.
- The schema currently defines important FKs, but not every FK column has a dedicated standalone index. Add indexes only after reviewing real query plans and duplicate composite-index coverage.

## Validation limits
Static source validation only. PostgreSQL migration execution, existing-data orphan scans, `pg_constraint` inspection, `EXPLAIN ANALYZE`, and production backup/restore verification require a configured live PostgreSQL database and were not run here.
