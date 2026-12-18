# AI TRADING ERP — Super Admin / Administrator Manual (English + Urdu)

**Document status:** Administrative operating and deployment guidance. This is not a certification that the current source is production-ready. Complete every release gate before enabling live business use.

## 1. Administrator responsibilities / Administrator ki zimmedari
The Super Admin controls employee access, company setup and operational governance. Keep one named owner account under the business owner's control. Give each employee an individual account and least-privilege permissions. Review access when staff join, change duties or leave.

**Urdu:** Super Admin employees ke accounts, company setup aur system ke controls ka zimmedar hai. Owner ka account mehfooz rakhein. Har employee ka alag account banayein aur sirf zaroori permissions dein. Employee ki duty badalne ya job chhorne par access foran review karein.

## 2. Deployment prerequisites / System chalane ki sharaait
- Supported Node.js/npm versions and all locked dependencies must be installed from the package lockfile.
- Configure PostgreSQL and a dedicated application database. Keep production and staging databases separate.
- Set a unique, high-entropy `AUTH_SECRET` of at least 32 characters and the correct `DATABASE_URL`; never commit secrets to source control or include them in a shared ZIP. For Test Mode, configure `TEST_DATABASE_URL` to a separate PostgreSQL database. The application must keep Test Mode disabled when this variable is missing or points to the same database as `DATABASE_URL`.
- Configure HTTPS and a trusted reverse proxy. `x-real-ip` must be set by that trusted proxy; do not pass through a client-supplied value.
- Run database migrations in a reviewed maintenance window after a verified backup. Review migration output and application logs.
- Build and start the production application only after the dependency, migration and smoke-test gates pass.

**Urdu:** Node.js/npm dependencies install hon, PostgreSQL ka dedicated database ho, aur Staging aur Production alag hon. `AUTH_SECRET` kam az kam 32 characters ka random secret ho. `DATABASE_URL` sahi ho. Test Mode ke liye `TEST_DATABASE_URL` alag PostgreSQL database ka ho; agar yeh missing ho ya `DATABASE_URL` wale database jaisa ho to Test Mode band rehna chahiye. Secrets ZIP ya source control mein na rakhein. HTTPS aur trusted proxy configure karein. Migration se pehle backup verify karein. Build aur smoke tests pass hone ke baad hi production start karein.

## 3. Employee roles and permissions / Staff roles
The current source defines these role codes: `SUPER_ADMIN`, `ACCOUNTANT`, `ORDER_BOOKER`, `SALESMAN`, `STORE_KEEPER`, `PURCHASE_MANAGER`, and `CASHIER`. A role code alone is not proof that every permission is configured correctly. Review the permission map and test both allowed and denied actions for each role. A hidden menu is not a substitute for API authorization; protected API routes must enforce permissions server-side.

**Urdu:** Source mein Super Admin, Accountant, Order Booker, Salesman, Store Keeper, Purchase Manager aur Cashier roles maujood hain. Sirf role ka naam dekh kar permission sahi na samjhein. Har role ke allowed aur blocked actions test karein. Sirf menu chhupana security nahi; API par bhi server-side permission check zaroori hai.

## 4. User lifecycle / User account ka nizam
1. Create an individual account for the employee using the approved user-management workflow.
2. Assign only the modules/actions required for the employee's job.
3. Verify the employee can perform permitted actions and receives denial for prohibited actions.
4. When employment ends or credentials may be compromised, deactivate the account and revoke active sessions using the supported administrative controls.
5. Never send passwords in group chats or reuse one account across employees.

**Urdu:** Har employee ka alag account banayein. Duty ke mutabiq minimum permissions dein. Allowed aur denied actions test karein. Job khatam hone ya password leak hone par account disable aur sessions revoke karein. Password group mein share na karein.

## 5. Authentication security / Login security
The login endpoint now uses a PostgreSQL-backed counter keyed by an HMAC-SHA256 hash of normalized username plus the trusted proxy's `x-real-ip` value (or an unavailable-address marker). It allows up to eight failed attempts in a 15-minute window and temporarily blocks for 15 minutes. Raw username/address values are not stored in this table. Configure `AUTH_SECRET` securely and ensure the reverse proxy overwrites `x-real-ip`. The source regression test is not a substitute for a live PostgreSQL concurrency test. Add monitoring and periodic cleanup/retention review before production.

**Urdu:** Login protection PostgreSQL mein HMAC hash key ke zariye attempts count karti hai. 15 minute mein 8 ghalat attempts par 15 minute ka temporary block lagta hai. Table mein raw username/address save nahi hota. `AUTH_SECRET` secure rakhein aur proxy se `x-real-ip` overwrite karwayein. Source test asal PostgreSQL concurrency test ka badal nahi. Production se pehle monitoring aur purane records ki retention policy bhi verify karein.

## 6. Owner Preview / Test Mode — RELEASE BLOCKER
The current runtime source does not yet provide a verified Owner Preview/Test Mode or enforced Live/Test database isolation. Do not present a visual mode switch as implemented functionality. Before approval, implement separate database connections/configuration, visible mode indicator, server-side mode enforcement on every API and background job, and safeguards preventing test transactions from reaching live ledgers, stock, cash or reports. Test with synthetic data and prove that live database row counts/balances remain unchanged.

**Urdu:** Current runtime mein verified Owner Preview/Test Mode aur Live/Test database ki enforced separation abhi maujood nahi. Sirf button ya label ko Test Mode na samjhein. Is feature ke liye alag database, har API/job par server-side mode enforcement aur Live ledger/stock/cash ko test entries se bachana zaroori hai. Synthetic data se test karein aur sabit karein ke Live data bilkul nahi badla.

## 7. Accounting and stock control / Hisaab aur stock ke controls
- Maintain one Cash in Hand account and separate bank accounts through the Chart of Accounts design.
- Reconcile Cash Book, Cheque Book, bank statements and daily cash closing regularly.
- Review stock transfers/adjustments with source documents and approval evidence.
- Review customer receipts and supplier payments against their source invoices/bills; validate FIFO allocations and outstanding balances.
- DSR must be checked by sale date and Order Booker; returns, damage and discount must reduce net sales as designed.
- Ageing must show only remaining due, use original invoice/bill dates and FIFO payment allocation, and include last payment date.
- Salesman shortage/extra settlement must affect the Salesman ledger only, not the Customer ledger; test both shortage and excess cases.

**Urdu:** Cash in Hand aur har bank ka alag account Chart of Accounts mein rakhein. Cash Book, Cheque Book, bank statement aur daily cash closing milayein. Stock adjustment ke supporting documents rakhein. Receipts/payments ko asal invoices se milayein aur FIFO allocation check karein. DSR, Ageing aur Salesman Settlement ke rules ko sample transactions se test karein—Salesman ka shortage/extra Customer ledger ko affect nahi karna chahiye.

## 8. Backup and restore / Backup aur recovery
Before each production migration and on the approved daily schedule, create encrypted database backups in storage separate from the application host. Restrict access, record backup time and database/version, and retain according to company policy. A backup is not verified until a restore has succeeded in an isolated staging database and key totals have been reconciled. Do not overwrite production during a restore test.

**Urdu:** Production migration se pehle aur daily schedule ke mutabiq encrypted database backup alag storage mein banayein. Access limited rakhein. Backup tabhi verified hai jab isolated Staging database mein restore ho aur customer/supplier balances, stock aur cash totals reconcile hon. Restore test kabhi Production database par na karein.

## 9. Incident handling / Security ya data incident
If an account is compromised, disable it, rotate affected credentials/secrets, revoke sessions, preserve logs and investigate before re-enabling access. If balances or stock appear wrong, stop further posting in the affected workflow, preserve evidence and reconcile source documents. Never edit audit evidence to make an incident disappear.

**Urdu:** Account compromise ho to account disable karein, passwords/secrets rotate karein, sessions revoke karein aur logs mehfooz rakhein. Stock ya balances ghalat hon to mutaliqa posting rok kar documents se reconciliation karein. Audit evidence delete ya modify na karein.

## 10. Release checklist / Production se pehle checklist
- [ ] Clean dependency install succeeds from lockfile.
- [ ] Production build succeeds and application starts in staging.
- [ ] PostgreSQL migrations apply and rollback/recovery procedure is tested.
- [ ] Login throttle passes real concurrent PostgreSQL tests.
- [ ] Every API route has verified server-side authentication and authorization.
- [ ] Owner Preview/Test Mode and Live/Test isolation are implemented and proven.
- [ ] Sales, purchase, returns, receipts, payments, stock and accounting reconcile end-to-end.
- [ ] DSR, ageing, P&L, Cash Book, Cheque Book, Trial Balance and Balance Sheet are reconciled.
- [ ] Approved blue invoice and QR panel, PDF/print, desktop/mobile and Urdu/English are accepted.
- [ ] Encrypted backup and isolated restore test pass.
- [ ] User and Admin manuals are reviewed against the deployed version; UAT sign-off is recorded.

**Urdu:** Production se pehle dependencies, build, PostgreSQL migrations, login concurrency, API permissions, Test Mode isolation, tamam business workflows, reports, approved invoice/QR, print/PDF, mobile/desktop, Urdu/English, encrypted backup/restore aur UAT sab pass hone chahiye. Har item ka written sign-off rakhein.

## 11. Known current limitations / Filhal maloom rukawatein
At this checkpoint, dependency installation and production build are blocked by unavailable npm registry access and missing local Next.js/TypeScript binaries. PostgreSQL is not available in the work environment, so migrations and live database tests have not been executed. Test Mode isolation remains unimplemented. These are release blockers, not user setup mistakes.

**Urdu:** Is checkpoint par npm registry ki access na hone aur Next.js/TypeScript binaries missing hone ki wajah se clean install aur production build nahi hue. Work environment mein PostgreSQL available nahi, is liye migrations ya live database tests nahi chalaye gaye. Test Mode isolation abhi implement nahi. Yeh release blockers hain, aap ki ghalti nahi.
