# STEP88 — Duplicate return prevention across workflows

## Finding
STEP87 added salesman-settlement return values to DSR. Those lines are value-only and do not carry returned product quantities. The formal Sales Return workflow, however, posts product quantities back into warehouse stock. Without a shared source-document/quantity link, the same physical goods could be recorded in both workflows and DSR would deduct the value twice.

## Change
- Creating a salesman settlement with a return value now checks for an already-posted formal Sales Return on each affected invoice and blocks the duplicate path.
- Creating a formal Sales Return now checks for a non-rejected salesman settlement with returned value on that invoice and blocks the duplicate path.
- Both checks run inside the existing transaction after locking the original invoice row, serializing the two workflows against each other.
- Rejected salesman settlements do not block a later formal Sales Return.
- No database migration was required.

## Conservative rule
Because settlement returns currently contain only a monetary value, not product/quantity detail, the guard blocks a second return workflow for the same invoice rather than trying to guess whether two partial returns refer to different goods. Staff should use the formal Sales Return workflow when returned quantities and stock updates are required; use settlement return value only for value reconciliation where the invoice has no formal Sales Return.

## Verification
- STEP87 static checks: 8/8 passed.
- STEP88 duplicate-return static checks: 9/9 passed.
- PostgreSQL concurrency/integration tests and production build are not run in this environment.
