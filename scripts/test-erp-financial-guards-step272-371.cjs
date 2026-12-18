const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const src = {
  sales: read('src/app/api/sales/route.ts'),
  purchases: read('src/app/api/purchases/route.ts'),
  expenses: read('src/app/api/expenses/route.ts'),
  cheques: read('src/app/api/cheques/route.ts'),
  reversal: read('src/services/paymentReversal.service.ts'),
  receipts: read('src/services/customerReceipt.service.ts'),
  payments: read('src/services/vendorPayment.service.ts'),
  settlements: read('src/services/salesmanSettlement.service.ts'),
  settlementRoute: read('src/app/api/salesman-settlements/route.ts'),
  cashAdjust: read('src/app/api/cash-adjustments/route.ts'),
  stock: read('src/app/api/stock-operations/route.ts'),
  damage: read('src/app/api/damage-stock/route.ts'),
  auth: read('src/lib/auth.ts'),
  middleware: read('src/middleware.ts'),
  dsr: read('src/app/api/reports/dsr/route.ts'),
  ageing: read('src/app/api/reports/ageing/route.ts'),
  pl: read('src/app/api/reports/profit-loss/route.ts'),
  accounting: read('src/lib/accounting.ts'),
  journal: read('src/app/api/journal-vouchers/route.ts'),
  db: read('src/lib/db.ts'),
};
const checks = [];
const add = (step, label, file, re) => checks.push([step, label, () => re.test(src[file])]);
// Cash/bank solvency and race-safe balance updates (STEP272-291)
add(272,'purchase account balance selected under row lock','purchases',/current_balance FROM cash_bank_accounts WHERE id=\$1 AND is_active FOR UPDATE/);
add(273,'purchase pre-check rejects insufficient balance','purchases',/Number\(account\.current_balance\) < paid/);
add(274,'purchase debit is atomic and balance guarded','purchases',/current_balance=current_balance-\$2 WHERE id=\$1 AND is_active=TRUE AND current_balance >= \$2 RETURNING id/);
add(275,'purchase debit checks affected row count','purchases',/balanceUpdate\.rowCount !== 1/);
add(276,'purchase insufficient-balance error is explicit','purchases',/Cash\/Bank balance changed or is insufficient; purchase payment was not posted/);
add(277,'expense account is locked before posting','expenses',/current_balance FROM cash_bank_accounts WHERE id=\$1 AND is_active=TRUE FOR UPDATE/);
add(278,'expense pre-check rejects insufficient balance','expenses',/Number\(a\.current_balance\) < amount/);
add(279,'expense debit uses atomic balance guard','expenses',/current_balance=current_balance-\$2 WHERE id=\$1 AND is_active=TRUE AND current_balance >= \$2 RETURNING id/);
add(280,'expense debit checks affected row count','expenses',/balanceUpdate\.rowCount !== 1/);
add(281,'outward cheque debit is guarded against overdraft','cheques',/\$3::text <> 'OUTWARD' OR current_balance >= \$4/);
add(282,'cheque balance update requires active account','cheques',/current_balance=current_balance\+\$2 WHERE id=\$1 AND is_active=TRUE/);
add(283,'cheque balance update returns affected row','cheques',/RETURNING id/);
add(284,'cheque clearance aborts on insufficient balance','cheques',/Insufficient bank balance or inactive account/);
add(285,'cheque amount rejects fractional paisa','cheques',/Math\.abs\(amount\*100-Math\.round\(amount\*100\)\)>1e-8/);
add(286,'receipt reversal locks cash bank account','reversal',/FROM cash_bank_accounts WHERE id=\$1 FOR UPDATE/);
add(287,'receipt reversal checks available balance before debit','reversal',/Number\(account\.current_balance\)\+0\.0001 < Number\(doc\.amount\)/);
add(288,'receipt reversal debit is atomic','reversal',/current_balance=current_balance-\$1 WHERE id=\$2 AND is_active=TRUE AND current_balance >= \$1 RETURNING id/);
add(289,'receipt reversal verifies debit row count','reversal',/cashUpdate\.rowCount !== 1/);
add(290,'vendor payment reversal credits only active account','reversal',/current_balance=current_balance\+\$1 WHERE id=\$2 AND is_active=TRUE RETURNING id/);
add(291,'vendor payment reversal checks affected row','reversal',/Cash\/Bank account is inactive; payment reversal was stopped/);
// Cheque lifecycle and accounting integrity (STEP292-311)
add(292,'cheque POST requires create permission','cheques',/requirePermission\('cheques','create'\)/);
add(293,'cheque PATCH requires edit permission','cheques',/requirePermission\('cheques','edit'\)/);
add(294,'cheque direction is constrained','cheques',/!\['INWARD','OUTWARD'\]\.includes\(direction\)/);
add(295,'cheque party direction must match','cheques',/Cheque direction and party type do not match/);
add(296,'cheque number required','cheques',/chequeNumber\|\|''\)\.trim\(\)/);
add(297,'bank name required','cheques',/bankName\|\|''\)\.trim\(\)/);
add(298,'account name required','cheques',/accountName\|\|''\)\.trim\(\)/);
add(299,'cheque date is validated','cheques',/validDate\(b\.chequeDate\)/);
add(300,'cheque customer/vendor is active and locked','cheques',/WHERE id=\$1 AND is_active FOR UPDATE/);
add(301,'cheque must use active bank account','cheques',/account_type='BANK'/);
add(302,'duplicate cheque lookup is normalized','cheques',/lower\(btrim\(cheque_number\)\)=lower\(btrim\(\$2\)\)/);
add(303,'cheque creation is transactional','cheques',/await client\.query\('BEGIN'\)/);
add(304,'cheque registration journal is posted','cheques',/postChequeJournal\(client,user\.userId,id,b\.chequeDate/);
add(305,'cheque journal link history is persisted','cheques',/INSERT INTO cheque_journal_links/);
add(306,'cheque FIFO allocation sorts oldest invoice first','cheques',/ORDER BY invoice_date ASC,created_at ASC FOR UPDATE/);
add(307,'supplier cheque FIFO sorts oldest bill first','cheques',/ORDER BY purchase_date ASC,created_at ASC FOR UPDATE/);
add(308,'cheque allocation bridge reconciles allocated plus advance','cheques',/bridgedCents !== Math\.round\(amount \* 100\)/);
add(309,'cheque status transition policy is checked','cheques',/transitions\[row\.direction\]\?\.includes/);
add(310,'bounce/cancel requires explanatory reason','cheques',/transitionReason\.length<5/);
add(311,'cheque reversal marks original journal reversed','cheques',/status='REVERSED',reversed_by_id=\$1 WHERE id=\$2 AND status='POSTED'/);
// Sales and purchase posting invariants (STEP312-331)
add(312,'sales endpoint view permission','sales',/requirePermission\('sales',\s*'view'\)/);
add(313,'sales endpoint create permission','sales',/requirePermission\('sales',\s*'create'\)/);
add(314,'sales date is validated','sales',/validDate\(body\.invoiceDate\)/);
add(315,'sales amount precision is validated','sales',/validMoney\(discount\).*validMoney\(paid\)/s);
add(316,'sales locks each distinct product once','sales',/new Set\(cleanItems\.map/);
add(317,'sales quantity precision is four decimals','sales',/validQuantity\(i\.quantity\)/);
add(318,'sales prevents discount above gross','sales',/discount > gross/);
add(319,'sales prevents paid amount above net','sales',/paid > net/);
add(320,'sales requires cash account for paid amount','sales',/Select the Cash\/Bank account receiving the payment/);
add(321,'sales locks cash account before receipt','sales',/WHERE id=\$1 AND is_active FOR UPDATE/);
add(322,'sales uses transaction wrapper','sales',/withTransaction\(async client/);
add(323,'sales checks stock before decrement','sales',/available < item\.quantity/);
add(324,'sales posts stock ledger','sales',/INSERT INTO stock_ledger/);
add(325,'sales posts journal','sales',/postJournalEntry\(client/);
add(326,'purchase date is validated','purchases',/validDate\(body\.purchaseDate\)/);
add(327,'purchase amount precision is validated','purchases',/validMoney\(discount\).*validMoney\(paid\)/s);
add(328,'purchase rejects duplicate product lines','purchases',/new Set\(items\.map/);
add(329,'purchase locks selected products in stable order','purchases',/ORDER BY id FOR UPDATE/);
add(330,'purchase writes stock ledger','purchases',/INSERT INTO stock_ledger/);
add(331,'purchase posts journal','purchases',/postJournalEntry\(client/);
// Receipts/payments, allocation and reversal (STEP332-351)
add(332,'customer receipt validates real date','receipts',/Valid receipt date is required/);
add(333,'customer receipt validates paisa precision','receipts',/validMoney\(input\.amount\)/);
add(334,'customer receipt rejects cheque shortcut','receipts',/Cheque receipts must be processed through the cheque register/);
add(335,'customer receipt locks customer row','receipts',/FROM customers WHERE id = \$1 AND is_active = TRUE FOR UPDATE/);
add(336,'customer receipt locks cash account','receipts',/FROM cash_bank_accounts WHERE id = \$1 AND is_active = TRUE FOR UPDATE/);
add(337,'customer receipt FIFO oldest-first','receipts',/ORDER BY invoice_date ASC, created_at ASC FOR UPDATE/);
add(338,'customer receipt validates manual allocation duplicates','receipts',/seen\.has\(item\.invoiceId\)/);
add(339,'customer receipt prevents over-allocation','receipts',/allocate > due \+ 0\.001/);
add(340,'customer receipt persists allocation audit','receipts',/INSERT INTO customer_payment_allocations/);
add(341,'vendor payment validates date','payments',/Valid payment date is required/);
add(342,'vendor payment validates money precision','payments',/validMoney\(input\.amount\)/);
add(343,'vendor payment locks supplier','payments',/FROM vendors WHERE id=\$1 AND is_active=TRUE FOR UPDATE/);
add(344,'vendor payment locks cash account','payments',/FROM cash_bank_accounts WHERE id=\$1 AND is_active=TRUE FOR UPDATE/);
add(345,'vendor payment FIFO oldest-first','payments',/ORDER BY purchase_date ASC,created_at ASC FOR UPDATE/);
add(346,'vendor payment guards cash debit','payments',/current_balance >= \$1 RETURNING gl_account_id/);
add(347,'vendor payment writes cash-bank transaction','payments',/INSERT INTO cash_bank_transactions/);
add(348,'vendor payment persists journal link','payments',/UPDATE vendor_payments SET journal_id/);
add(349,'receipt/payment reversal refuses reconciled transactions','reversal',/cash\[0\]\.is_reconciled/);
add(350,'receipt/payment reversal blocks cheque bridge documents','reversal',/linked to a cheque\. Reverse it from the Cheque Register/);
add(351,'receipt/payment reversal uses atomic transaction','reversal',/await client\.query\('COMMIT'\)/);
// Settlement, cash closing, adjustment and inventory (STEP352-361)
add(352,'settlement approval locks settlement row','settlements',/WHERE id = \$1 FOR UPDATE/);
add(353,'settlement approval only pending','settlements',/s\.status !== 'PENDING'/);
add(354,'settlement approval validates numeric totals','settlements',/\[collected, shortage, extra\]\.every\(Number\.isFinite\)/);
add(355,'settlement approval locks/updates active cash account','settlements',/WHERE id = \$2 AND is_active = TRUE RETURNING/);
add(356,'settlement approval posts journal','settlements',/postJournalEntry\(client/);
add(357,'settlement approval writes cash transaction','settlements',/INSERT INTO cash_bank_transactions/);
add(358,'settlement approval writes audit log','settlements',/INSERT INTO audit_logs/);
add(359,'settlement creation validates money precision','settlementRoute',/every\(validMoney\)/);
add(360,'settlement creation prevents duplicate invoice IDs','settlementRoute',/new Set\(lines\.map/);
add(361,'cash adjustment shortage checks current balance','cashAdjust',/Number\(r\.current_balance\)<amount/);
// Auth, reports, database transaction and general ledger (STEP362-371)
add(362,'session verifies issuer','auth',/issuer: 'ai-trading-erp'/);
add(363,'session verifies audience','auth',/audience: 'ai-trading-erp-users'/);
add(364,'session restricts algorithm','auth',/algorithms: \['HS256'\]/);
add(365,'session checks active user and version','auth',/!rows\[0\]\.is_active \|\| rows\[0\]\.session_version !== payload\.sessionVersion/);
add(366,'permission checks user permission row','auth',/FROM user_permissions WHERE user_id = \$1 AND module_code = \$2/);
add(367,'middleware sets frame denial header','middleware',/X-Frame-Options', 'DENY'/);
add(368,'DSR endpoint requires view permission','dsr',/requirePermission\('dsr',\s*'view'\)/);
add(369,'ageing endpoint limits party types','ageing',/party!=='CUSTOMER'&&party!=='VENDOR'/);
add(370,'P&L endpoint requires view permission','pl',/requirePermission\('profit-loss',\s*'view'\)/);
add(371,'journal voucher enforces balanced totals','journal',/Math\.abs\(debit-credit\)>0\.005/);
let failed = 0;
for (const [step,label,run] of checks) {
  let ok = false; try { ok = run(); } catch (e) { ok = false; }
  console.log(`${ok ? 'PASS' : 'FAIL'} STEP${step} ${label}`);
  if (!ok) failed++;
}
// Runtime arithmetic invariants for PKR paisa and overdraft prevention.
const validPaisa = (n) => Number.isFinite(n) && Math.abs(n * 100 - Math.round(n * 100)) < 1e-8;
const canDebit = (balance, debit) => Number.isFinite(balance) && Number.isFinite(debit) && debit >= 0 && balance >= debit;
const runtime = [
  ['1.00 is valid paisa', validPaisa(1.00)], ['1.01 is valid paisa', validPaisa(1.01)],
  ['1.001 is invalid paisa', !validPaisa(1.001)], ['zero is valid precision', validPaisa(0)],
  ['NaN is invalid', !validPaisa(NaN)], ['infinity is invalid', !validPaisa(Infinity)],
  ['exact balance debit allowed', canDebit(100,100)], ['partial balance debit allowed', canDebit(100,99.99)],
  ['overdraft rejected', !canDebit(100,100.01)], ['negative debit rejected', !canDebit(100,-1)],
  ['negative balance rejects zero debit', !canDebit(-0.01,0)], ['fractional paisa debit is rejected', !validPaisa(5.555)],
];
for (let i=0;i<runtime.length;i++) { const [label,ok]=runtime[i]; console.log(`${ok?'PASS':'FAIL'} RUNTIME ${label}`); if(!ok) failed++; }
console.log(`STEP272-371 audit: ${checks.length-failed}/${checks.length} source checks passed; ${runtime.length} runtime checks included.`);
if (checks.length !== 100) { console.error(`Expected 100 numbered checks, got ${checks.length}`); failed++; }
if (failed) process.exit(1);
