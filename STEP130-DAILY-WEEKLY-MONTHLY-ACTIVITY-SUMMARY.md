# STEP130 — Daily, Weekly and Monthly Activity Summary

## Scope
- Adds a read-only summary endpoint at `/api/activity-history/summary`.
- Supports daily, weekly and monthly grouping over available legacy business audit logs, business activity events and audit review events.
- Supports date range, employee-name and module filters.
- Reports total events, active employee count, source split, INSERT/UPDATE/DELETE counts and review decision counts.
- Adds a summary table to Activity History Manager and refreshes it when period or filters change.
- Requires the existing `audit:view` permission and returns `Cache-Control: no-store`.
- Caps output at 366 grouped periods.

## Data coverage limitation
Summaries include only records present in `audit_logs`, `business_activity_events` and `audit_exception_review_events`. They do not fabricate missing events. Business trigger coverage starts only after migration 044 is applied. No historical backfill is attempted.

## Validation
Run `npm run validate:step130` and `npm run validate:consolidated`.

Static source checks do not replace a live PostgreSQL integration test. No production database was connected or modified for this step.
