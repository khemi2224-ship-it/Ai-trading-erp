# STEP143 — Cheque-linked manual receipt/payment reversal protection

## Change
Manual Customer Receipt and Vendor Payment reversal now rejects a posted document when `cheque_id` is populated. The operator is directed to reverse the cheque through the Cheque Register instead.

## Why
Cheque registration creates a linked receipt/payment bridge and a separate cheque accounting trail. Allowing the bridge to be reversed independently could leave the cheque active while its party allocation and receipt/payment journal had already been reversed. The guard prevents that split path.

## Safety behavior
- The source receipt/payment row is locked with `FOR UPDATE` before its status and cheque link are checked.
- The cheque-link guard executes before party, allocation, cash/bank, or journal mutations.
- Existing Cheque Register reversal remains responsible for reversing the linked bridge and cheque accounting in its transaction.
- Existing `POSTED` checks prevent a second cheque reversal after the linked bridge has been cancelled.
- Non-cheque manual receipts/payments retain the existing manual reversal workflow.

## Validation
Run `npm run validate:step143` and `npm run validate:consolidated`.

These are source-level checks. A live PostgreSQL concurrency/integration test and a Next.js production build have not been run as part of this step.
