# STEP124 — Audit Exception Review & Approval Workflow

## Included
- Adds `audit_exception_reviews` to hold a point-in-time JSON snapshot of a STEP123 exception.
- Adds `GET/POST/PATCH /api/audit-exceptions/reviews` for listing, submitting, independently reviewing, and resolving cases.
- Uses the existing permission system with the `audit` module (`view`, `create`, `approve`). Super Admin retains the existing permission bypass.
- Enforces a four-eyes rule: the submitter cannot approve or reject their own case.
- Reject decisions require a reason. Only approved cases can be marked resolved.
- Prevents duplicate pending cases for the same check code and source record.
- Stores submitter/reviewer/resolver identities and timestamps, and preserves the submitted snapshot.

## Safety boundary
This workflow records a review decision only. It does not edit, delete, reverse, or repair any source business transaction. Approval means the exception was reviewed, not that the underlying issue was fixed. A separate, explicitly authorized correction workflow must be designed for any future repair action.

## Apply
Run the existing migration runner after taking a database backup:

```bash
npm run db:migrate
```

Then validate:

```bash
npm run validate:step124
npm run validate:consolidated
```

Ensure employee permissions include the `audit` module where appropriate. The existing role-based permission editor must grant `view`, `create`, and `approve` separately.

## API
- `GET /api/audit-exceptions/reviews?status=PENDING&limit=100` — list cases (`status=ALL` includes all states).
- `POST /api/audit-exceptions/reviews` — submit `{ checkCode, sourceRecordId, documentNumber?, severity?, snapshot }`.
- `PATCH /api/audit-exceptions/reviews` — approve/reject `{ id, decision: "APPROVED"|"REJECTED", note? }`, or resolve an approved case `{ id, decision: "RESOLVED" }`.

No live PostgreSQL migration or authenticated HTTP integration test was run in this build environment.
