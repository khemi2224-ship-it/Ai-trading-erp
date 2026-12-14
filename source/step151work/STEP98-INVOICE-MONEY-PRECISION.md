# STEP98 — Sales and Purchase Invoice Money Precision

## Finding
Sales and purchase invoice routes accepted item rates, discounts, and paid/received amounts with more than two decimal places. This could create inconsistent values when the journal layer or NUMERIC(15,2) database columns round or reject the same values differently.

## Change
- Added finite two-decimal money validation for discounts, received/paid amounts, and item rates in both invoice APIs.
- Added positive quantity validation with a maximum of four decimal places.
- All checks run before opening the database transaction.
- Added STEP98 to the consolidated static validation command.

## Verification
Run `npm run validate:step98` and `npm run validate:consolidated`. These are source-level checks only; production build and PostgreSQL integration tests remain required.
