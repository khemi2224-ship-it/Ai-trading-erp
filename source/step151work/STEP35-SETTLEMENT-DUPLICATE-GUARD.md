# Step 35 — Salesman Settlement Duplicate-Invoice Guard

Prevents the same posted sales invoice from being included in more than one non-rejected salesman settlement. The check runs inside the settlement-creation transaction after the invoice rows are locked, so the server—not the browser—enforces the rule.

- PENDING and APPROVED settlements block reuse of their invoice lines.
- REJECTED settlements do not block a corrected resubmission.
- The error identifies the earlier settlement number and status.
- No database schema change or data rewrite is required.

## Validation still required before production
Run TypeScript checks, production build, and concurrent transaction tests against a restored PostgreSQL test database. The guard should be tested with two simultaneous attempts for the same invoice; confirm only one can be created.
