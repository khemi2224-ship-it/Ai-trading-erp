# STEP144 — Cheque original journal reversal reconciliation

## Change
When an inward or outward cheque is bounced or cancelled, the workflow already reverses the customer/vendor invoice allocations and creates a balancing cheque journal. It now also marks the original cheque registration journal `REVERSED` and stores the newly posted balancing journal in `reversed_by_id`.

## Safety
- Requires both original and reversal journal IDs.
- Updates only an original journal still in `POSTED` state.
- Requires exactly one row to be updated; otherwise the transaction aborts.
- The guard runs before the cheque status is committed.
- The enclosing cheque transaction rolls back all party, allocation, journal, and status changes if the guard fails.

## Validation
Run `npm run validate:step144` and `npm run validate:consolidated`.

## Scope note
This is source-level validation. Live PostgreSQL integration, concurrency tests, and production build remain pending.
