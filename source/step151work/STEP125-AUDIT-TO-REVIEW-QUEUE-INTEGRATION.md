# STEP125 — STEP123 Live Audit to Review Queue Integration

## What changed
- Added `npm run audit:queue:step125` to run the STEP123 read-only PostgreSQL audit and import its findings into `public.audit_exception_reviews`.
- The importer accepts only the twelve known STEP123 check codes and only the expected STEP123 JSON report shape.
- Every finding is stored as a bounded point-in-time JSON snapshot, linked to its source record ID and document number.
- Existing pending cases are not duplicated; the partial unique index is used with `ON CONFLICT ... DO NOTHING`.
- Only `public.audit_exception_reviews` is written. Customer, vendor, stock, invoice, payment, receipt and journal source records are never updated or deleted.
- Fixed the Review API's `ALL` filter so the existing All Cases screen option works.

## Required setup
1. Apply migrations, including `041_audit_exception_review_workflow.sql`.
2. Set `DATABASE_URL` in the server environment.
3. Set `AUDIT_QUEUE_SUBMITTED_BY` to the UUID of an existing authorized user who has the `audit:create` permission. This CLI importer uses the configured database credential and does not bypass the database's foreign-key requirement.
4. Install project dependencies, then run `npm run audit:queue:step125`.
5. Open **Audit Reviews** and select **All cases** or **Pending** to review the imported findings.

## Safety and limits
- The source scan is performed by STEP123 inside a read-only transaction with its existing query timeout and per-check 500-row cap.
- The subsequent write transaction inserts review snapshots only. It does not approve, resolve, repair, or alter source records.
- Findings already present as PENDING are counted as duplicates and left unchanged. A previously rejected, approved, or resolved finding can be re-submitted as a new pending case because the uniqueness rule is pending-only.
- If the audit fails, the report is invalid, the user UUID is missing, or queue insertion fails, the importer exits with an error; queue inserts are rolled back as one transaction.
- This package does not claim a live database run. A configured PostgreSQL database and valid user UUID are required for operational execution.
