# Step 54 — Functional Company Settings

- Added authenticated GET/PATCH endpoints at `/api/settings/company`.
- Settings page now loads and saves software display name, company name, address, phone, email, currency code, and default language.
- Settings writes require the `SETTINGS` edit permission; Super Admin is authorized by the existing permission helper.
- ERP sidebar and top bar now read software/company names from `company_settings` rather than hard-coded labels.
- Existing logo key and approved artwork are not modified. Logo file upload/replacement is intentionally not exposed in this step.
- Uses the existing `company_settings` table from `schema.sql`; no new SQL migration is required for these fields.

Validation: source-level checks and ZIP integrity only. A production Next.js build and PostgreSQL runtime test were not run because dependencies (`node_modules`) and a configured live database are not available in this environment.
