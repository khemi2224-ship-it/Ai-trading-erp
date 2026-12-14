# STEP3063–3072 — Bilingual Manuals and Security Regression

Date: 13 December 2026

## Delivered
- `manuals/AI-TRADING-USER-MANUAL-EN-UR.md`: employee guide covering login, navigation, master data, sales/purchases/returns, receipts/payments, cash/bank/cheques, reports, controls and common problems in English and Roman Urdu.
- `manuals/AI-TRADING-ADMIN-MANUAL-EN-UR.md`: Super Admin guide covering deployment prerequisites, roles/permissions, employee lifecycle, login security, Test Mode blocker, accounting/stock controls, backup/restore, incident response and a production release checklist.
- Both documents explicitly distinguish implemented source behavior from release blockers. They are Markdown documents that can be printed/exported to PDF from a Markdown viewer or browser; no PDF conversion was performed in this environment.

## Login route correction
Successful login now clears the persistent throttle record before issuing the session cookie. If the database clear operation fails, the route will not issue a session cookie and then return an error. This ordering was checked by the updated source regression.

## Verification
- Manual validation: **10/10 PASS**.
- Login-throttling source regression: **10/10 PASS**.
- Consolidated offline validation: **PASS**, exit 0.
- Release-gate source audit: **7/10 PASS; 3 blockers remain**.
- Migration preflight and build-readiness outputs are included in `source/step151work/`; the migration preflight does not apply migrations. Build readiness remains blocked by missing local Next.js/TypeScript binaries.

## Remaining blockers
1. Runtime Owner Preview/Test Mode is not implemented.
2. Enforced Live/Test database and storage isolation is not implemented.
3. Clean dependency installation and Next.js production build remain blocked by unavailable registry/cache and missing local binaries.
4. PostgreSQL migration execution/rollback, real concurrent login tests, end-to-end financial workflows, browser/device acceptance, invoice/QR/PDF/print, encrypted backup/restore and UAT remain unverified.

## Safety status
No live database or business records were accessed or changed. The manuals are operational documentation, not proof of feature acceptance. All six Finalization Sprint phases remain in progress; the package is **not approved for live business use**.
