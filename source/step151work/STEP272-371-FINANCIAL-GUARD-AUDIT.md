# AI TRADING ERP — STEP272–STEP371 Financial Guard & Control Audit

**Target:** 100 steps (STEP272–STEP371).

## Completed step register

STEP272 — purchase account balance selected under row lock.
STEP273 — purchase pre-check rejects insufficient balance.
STEP274 — purchase debit is atomic and balance guarded.
STEP275 — purchase debit checks affected row count.
STEP276 — purchase insufficient-balance error is explicit.
STEP277 — expense account is locked before posting.
STEP278 — expense pre-check rejects insufficient balance.
STEP279 — expense debit uses atomic balance guard.
STEP280 — expense debit checks affected row count.
STEP281 — outward cheque debit is guarded against overdraft.
STEP282 — cheque balance update requires active account.
STEP283 — cheque balance update returns affected row.
STEP284 — cheque clearance aborts on insufficient balance.
STEP285 — cheque amount rejects fractional paisa.
STEP286 — receipt reversal locks cash bank account.
STEP287 — receipt reversal checks available balance before debit.
STEP288 — receipt reversal debit is atomic.
STEP289 — receipt reversal verifies debit row count.
STEP290 — vendor payment reversal credits only active account.
STEP291 — vendor payment reversal checks affected row.
STEP292 — cheque POST requires create permission.
STEP293 — cheque PATCH requires edit permission.
STEP294 — cheque direction is constrained.
STEP295 — cheque party direction must match.
STEP296 — cheque number required.
STEP297 — bank name required.
STEP298 — account name required.
STEP299 — cheque date is validated.
STEP300 — cheque customer/vendor is active and locked.
STEP301 — cheque must use active bank account.
STEP302 — duplicate cheque lookup is normalized.
STEP303 — cheque creation is transactional.
STEP304 — cheque registration journal is posted.
STEP305 — cheque journal link history is persisted.
STEP306 — cheque FIFO allocation sorts oldest invoice first.
STEP307 — supplier cheque FIFO sorts oldest bill first.
STEP308 — cheque allocation bridge reconciles allocated plus advance.
STEP309 — cheque status transition policy is checked.
STEP310 — bounce/cancel requires explanatory reason.
STEP311 — cheque reversal marks original journal reversed.
STEP312 — sales endpoint view permission.
STEP313 — sales endpoint create permission.
STEP314 — sales date is validated.
STEP315 — sales amount precision is validated.
STEP316 — sales locks each distinct product once.
STEP317 — sales quantity precision is four decimals.
STEP318 — sales prevents discount above gross.
STEP319 — sales prevents paid amount above net.
STEP320 — sales requires cash account for paid amount.
STEP321 — sales locks cash account before receipt.
STEP322 — sales uses transaction wrapper.
STEP323 — sales checks stock before decrement.
STEP324 — sales posts stock ledger.
STEP325 — sales posts journal.
STEP326 — purchase date is validated.
STEP327 — purchase amount precision is validated.
STEP328 — purchase rejects duplicate product lines.
STEP329 — purchase locks selected products in stable order.
STEP330 — purchase writes stock ledger.
STEP331 — purchase posts journal.
STEP332 — customer receipt validates real date.
STEP333 — customer receipt validates paisa precision.
STEP334 — customer receipt rejects cheque shortcut.
STEP335 — customer receipt locks customer row.
STEP336 — customer receipt locks cash account.
STEP337 — customer receipt FIFO oldest-first.
STEP338 — customer receipt validates manual allocation duplicates.
STEP339 — customer receipt prevents over-allocation.
STEP340 — customer receipt persists allocation audit.
STEP341 — vendor payment validates date.
STEP342 — vendor payment validates money precision.
STEP343 — vendor payment locks supplier.
STEP344 — vendor payment locks cash account.
STEP345 — vendor payment FIFO oldest-first.
STEP346 — vendor payment guards cash debit.
STEP347 — vendor payment writes cash-bank transaction.
STEP348 — vendor payment persists journal link.
STEP349 — receipt/payment reversal refuses reconciled transactions.
STEP350 — receipt/payment reversal blocks cheque bridge documents.
STEP351 — receipt/payment reversal uses atomic transaction.
STEP352 — settlement approval locks settlement row.
STEP353 — settlement approval only pending.
STEP354 — settlement approval validates numeric totals.
STEP355 — settlement approval locks/updates active cash account.
STEP356 — settlement approval posts journal.
STEP357 — settlement approval writes cash transaction.
STEP358 — settlement approval writes audit log.
STEP359 — settlement creation validates money precision.
STEP360 — settlement creation prevents duplicate invoice IDs.
STEP361 — cash adjustment shortage checks current balance.
STEP362 — session verifies issuer.
STEP363 — session verifies audience.
STEP364 — session restricts algorithm.
STEP365 — session checks active user and version.
STEP366 — permission checks user permission row.
STEP367 — middleware sets frame denial header.
STEP368 — DSR endpoint requires view permission.
STEP369 — ageing endpoint limits party types.
STEP370 — P&L endpoint requires view permission.
STEP371 — journal voucher enforces balanced totals.

## Actual code corrections

1. **Purchase invoice payments:** account balance is selected under row lock; insufficient balance is rejected before posting; the debit update is atomic, active-account guarded, and must affect exactly one row.
2. **Expenses:** retained the locked balance pre-check and added a second atomic debit guard with affected-row validation so a concurrent balance change cannot create an overdraft.
3. **Outward cheque clearance:** cheque amount now rejects fractional paisa; bank debit is conditional on sufficient current balance and active account; a failed update aborts the transaction.
4. **Receipt reversal:** cash debit is atomic, active-account guarded, and checks affected-row count. Supplier-payment reversal also verifies the active cash/bank account credit update.

## Validation performed

- 100/100 source-contract checks passed across finance, cheque lifecycle, sales/purchases, receipts/payments, settlements, cash controls, inventory, auth and reports.
- 12/12 runtime arithmetic checks passed for paisa precision and debit/overdraft boundary cases.
- TypeScript transpile syntax validation passed for all 4 modified TypeScript files (syntax check only; not a full typecheck).
- Previous configured validation targets were run again through `npm run validate:consolidated`.
- No live PostgreSQL credentials or running database were supplied; SQL transactions were not integration-tested against a live database.
- `node_modules` is absent in the supplied package, so a Next.js production build and browser workflow test could not be run.
- Production readiness is not claimed. This package contains source-level fixes and automated source/arithmetic validation; deployment still needs DB migration, live integration and browser acceptance testing.
