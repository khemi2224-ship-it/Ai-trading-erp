# STEP132 — ERP module routing coverage guard

## Work completed
- Added a repeatable validator for the ERP module registry and its rendered route conditions.
- Validator checks unique registry keys, complete registry-to-render mapping, no orphan render conditions, existence of imported manager component files, and retention of the safe placeholder fallback.
- Added `npm run validate:step132` and included it in `npm run validate:consolidated`.
- No business posting logic, database schema, migrations, branding or approved invoice design was changed.

## Verification
- All 34 registered ERP modules have explicit render conditions.
- All imported component file paths resolve.
- STEP132 validator: 6/6 checks passed.
- Consolidated validation is to be rerun after this change.

## Limits
This is a source-level route coverage guard. It does not prove browser rendering, permissions against a live database, transaction posting correctness, or production build success.
