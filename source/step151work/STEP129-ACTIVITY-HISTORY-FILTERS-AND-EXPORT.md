# STEP129 — Activity History Filters and Export

## Delivered
- Added date-from/date-to filters; the end date is inclusive through the full day.
- Added employee-name, module, and exact action filters while retaining source and free-text search.
- Added permission-protected CSV and JSON downloads from the existing read-only activity endpoint.
- CSV values are quoted and embedded quotes escaped; UTF-8 BOM is included for spreadsheet compatibility.
- Screen queries are capped at 500 rows; exports are capped at 10,000 rows per request.
- Audit review history remains visible even if the linked employee account is no longer available (LEFT JOIN with a fallback label).
- Added clear-filters control and filter summary behavior.

## Safety and limitations
- All endpoints continue to require `audit:view`; exports do not grant additional access.
- The API remains read-only and does not update/delete business records or audit history.
- This stage was statically validated. No live PostgreSQL query, browser interaction, or production build was run in this environment.
- Export limit is per request; large histories should be exported in smaller date ranges.
