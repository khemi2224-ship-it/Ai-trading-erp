# Step 10 — Vehicle Master

Added a Vehicle Register at `/vehicles` with registration number, vehicle name/type, driver name, driver contact, search, and Active/Inactive controls. The API supports list/create/activate/deactivate and enforces the `VEHICLE` view/create/edit permissions. Inactive vehicles are retained so historical references are not deleted.

## Sales invoice linkage
The existing `sales_invoices` table already contains nullable foreign keys for `order_booker_id`, `salesman_id`, and `vehicle_id`. This preserves the intended relationship at database level. The Sales screen is still a placeholder; invoice-entry UI and posting workflow that requires selecting all three are a later step and are not claimed complete in Step 10.

## Database
The base schema already creates `vehicles`; no new table migration is required for this step. Ensure the database has been initialized from the project's schema.

## Validation
ZIP integrity was checked. Full Next.js build and live PostgreSQL integration tests have not been run in this environment. Do not use for live accounting until the full workflows and permissions are tested.
