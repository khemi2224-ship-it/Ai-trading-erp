# AI TRADING ERP — Target 3: STEP182–STEP211

## Scope and result

This target audits the existing database, sales, purchase, customer/vendor payment, stock, accounting, DSR, ageing, and Profit & Loss implementation. The project already contained these modules; this batch focused on verifying their contracts and correcting a user-facing balance-display defect.

## Steps

- STEP182 — Customer/vendor schema audit — COMPLET
- STEP183 — Customer/vendor unique-code audit — COMPLET
- STEP184 — Customer/vendor active-status audit — COMPLET
- STEP185 — Sales invoice party/warehouse relationship audit — COMPLET
- STEP186 — Order Booker/Salesman/Vehicle relationship audit — COMPLET
- STEP187 — Sales transaction atomicity audit — COMPLET
- STEP188 — Sales amount and quantity precision audit — COMPLET
- STEP189 — Sales master-record active-state audit — COMPLET
- STEP190 — Product and warehouse stock locking audit — COMPLET
- STEP191 — Insufficient stock prevention audit — COMPLET
- STEP192 — Sales discount permission audit — COMPLET
- STEP193 — Sales payment ceiling audit — COMPLET
- STEP194 — Sales journal posting audit — COMPLET
- STEP195 — Sales stock-ledger posting audit — COMPLET
- STEP196 — Sales invoice negative-due display correction — COMPLET
- STEP197 — Purchase transaction atomicity audit — COMPLET
- STEP198 — Purchase duplicate-product row validation audit — COMPLET
- STEP199 — Purchase discount ceiling audit — COMPLET
- STEP200 — Purchase payment ceiling audit — COMPLET
- STEP201 — Purchase journal and stock-ledger posting audit — COMPLET
- STEP202 — Purchase invoice negative-due display correction — COMPLET
- STEP203 — Customer receipt invoice-balance allocation audit — COMPLET
- STEP204 — Customer receipt FIFO allocation audit — COMPLET
- STEP205 — Vendor payment invoice-balance allocation audit — COMPLET
- STEP206 — Vendor payment FIFO allocation audit — COMPLET
- STEP207 — DSR returns and damage aggregation audit — COMPLET
- STEP208 — DSR discount and net calculation audit — COMPLET
- STEP209 — Customer/vendor ageing report audit — COMPLET
- STEP210 — Date-bounded posted-journal Profit & Loss audit — COMPLET
- STEP211 — Journal debit/credit balance guard audit — COMPLET

## Bug fixed

Sales and purchase invoice list APIs previously returned `net_amount - paid_amount - credited_amount` directly. When a fully paid invoice later received a return/credit, the displayed due could become negative. Both list queries now clamp displayed due to zero with PostgreSQL `GREATEST(0, ...)`. The underlying customer/vendor ledger credit remains intact; this change only prevents a negative amount from being shown as an outstanding invoice due.

## Verification

- Target source validator: 12 checks.
- Target operations contract suite: 30 checks.
- Full configured `validate:consolidated` suite was run; see the package validation log for output.
- ZIP archive integrity checked after packaging.

## Limitations

No live PostgreSQL server or production credentials were supplied. Therefore migrations, actual DB writes, browser-based employee workflows, real backup restoration, and production deployment were not exercised. These are not represented as completed live integration tests. The 30 steps above are source/schema contract audits and code-level correction work.
