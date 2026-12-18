# STEP149 — Bank Reconciliation Role Permission Matrix

- Centralized the Super Admin bypass and explicit per-user permission decision in `isRolePermissionAllowed`.
- `requirePermission` now uses the shared role-aware decision helper after fetching the current user's permission row.
- Bank Reconciliation read remains `view`; finalize and reopen remain `edit`.
- User Management exposes the `bank-reconciliation` module with the existing five independent actions.
- Added a role/action matrix covering Super Admin and six employee role codes, including deny-by-default, view-only and edit-only cases.

Validation is source/policy-level. It does not create test users in PostgreSQL or prove a live authenticated HTTP request. Apply migrations and run live database/auth integration tests before production use.
