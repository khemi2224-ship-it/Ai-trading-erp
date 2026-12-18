# STEP150 — Bank Reconciliation Permission Boundary Tests

This step adds deterministic policy-level tests for every permission action used by the application: view, create, edit, approve, and reverse.

Coverage includes literal boolean `true` acceptance, explicit false denial, malformed string/numeric values denial, missing/null rows, unknown actions, module-code normalization, Super Admin bypass, and bank reconciliation endpoint permission gates.

These are source/policy tests. They do not create database users, issue real session cookies, connect to PostgreSQL, or prove end-to-end HTTP authorization. Live database integration and production build remain outstanding.

Run with `npm run validate:step150` or as part of `npm run validate:consolidated`.
