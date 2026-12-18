# STEP87 — DSR salesman-settlement return integration

## Finding
The salesman settlement API stores returned goods value on each invoice line. The DSR report previously included formal posted sales returns but omitted returned goods recorded during an approved salesman settlement.

## Change
- DSR now includes approved settlement-line returned goods for the settlement dispatch date.
- Settlement return values are linked to the original sales invoice and aggregated per invoice.
- Existing standalone posted sales returns remain included.
- Pending/rejected settlements are excluded.
- Existing DSR net formula continues to subtract returns, damage, and discount.

## Important accounting/data note
The current schema does not link a settlement return line to a formal sales-return document. If staff record the same physical return in both workflows, the report can count it twice. Operationally, record each returned quantity/value in one workflow only until a shared source-document link is implemented.

## Verification limits
`npm run validate:step87` is a static source-integrity check. PostgreSQL query execution, live data reconciliation, and production build verification remain outstanding.
