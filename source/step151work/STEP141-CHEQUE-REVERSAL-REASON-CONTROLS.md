# STEP141 — Cheque Bounce / Cancellation Reason Controls

## Change
- Server now requires a non-empty, meaningful reason (minimum five characters) for BOUNCED and CANCELLED transitions.
- The reason is passed into the atomic cheque-to-invoice allocation reversal and stored in cheque status history.
- Cheque Register prompts the operator for a reason before submitting either terminal status.
- The server-side validation remains authoritative; UI validation is only a convenience.
- No accounting journal, cash/bank movement, invoice balance, allocation, or approved invoice design was changed in this step.

## Validation
- `npm run validate:step141`: 8/8 source-level checks passed.
- `npm run validate:consolidated`: all configured validators passed, including STEP141.
- ZIP integrity checked after packaging.

## Remaining release gates
- These are source-level checks, not a live PostgreSQL integration test.
- Apply migrations 001–049 to a disposable PostgreSQL database and test cheque registration, partial/full FIFO, advance application, bounce/cancel, duplicate requests, and concurrent allocation.
- Install dependencies and run the Next.js production build before any live use.
