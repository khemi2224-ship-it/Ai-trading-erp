# AI TRADING ERP — STEP3423–3922 (500-checkpoint batch)
Date: 14 December 2026

## Scope
This larger batch consolidates Owner Preview release-readiness regression coverage into one repeatable, dependency-free test command. The range contains 500 automated assertions grouped into five domains; it does not claim 500 new user-facing features.

1. Environment and PostgreSQL URL parsing/validation — 100 assertions.
2. Migration inventory, SQL file integrity and deterministic checksums — 100 assertions across the 24 numbered migrations plus inventory checks.
3. API database-mode route boundary — 100 assertions covering all 45 business routes and the three control-plane exceptions.
4. Runtime TEST/LIVE isolation and secret-handling contracts — 100 assertions.
5. Windows setup and runtime launcher ordering/recovery contracts — 100 assertions.

## Implementation
- Added `source/step151work/scripts/test-owner-preview-500-checkpoint-batch-step3423-3922.cjs`.
- Added npm commands `test:owner-preview-500-checkpoints:step3423-3922` and `validate:step3423-3922`.
- Added the new batch to `validate:consolidated`.
- Updated the master handover index and checksum manifests.
- Preserved prior source, docs, Owner Preview integration and 11 historical ZIP packages.

## Execution evidence
- New batch: **500/500 PASS**, 0 failures.
- Re-ran dependent Owner Preview suites: DB preflight 11/11; production launcher 8/8; TEST-default/LIVE lock 10/10; route boundary 4/4; runtime DB identity 8/8; PostgreSQL pool boundary 6/6; mode-selector tamper resistance 10/10; toolchain gate 10/10; network recovery 10/10; diagnostics 12/12.
- Combined checks executed in this turn: **589/589 PASS**.
- Node.js v22.16.0 and npm 10.9.2 available in the working environment.
- Package JSON parsed successfully.

## Limits — not release approval
These are source/static contract tests. The working environment still does not have installed project dependencies or a reachable npm registry, and does not provide the target Windows PowerShell/PostgreSQL setup. Therefore the following remain **NOT VERIFIED**:
- `npm ci` with the locked dependency set and actual Next.js production build;
- real PostgreSQL connections, base-schema initialization and migrations on separate disposable databases;
- Windows PowerShell bootstrap and production launcher execution;
- browser login, actual sales/purchases/returns/payments, inventory and ledger reconciliation;
- DSR, ageing, P&L, invoice PDF/printing, mobile UAT and backup/restore rehearsal.

Phase 1 Owner Preview remains **IN PROGRESS / NOT COMPLETE**. It is not approved for live company use. The owner must inspect the real running TEST preview before Phase 1 can be accepted. Phase 2 has not started.
