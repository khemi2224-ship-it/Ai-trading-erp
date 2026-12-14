# AI TRADING ERP — User Manual (English + Urdu)

**Document status:** Operational guide for the current source package. Some controls described as release blockers are explicitly marked; do not assume they are already available in the running application.

## 1. Purpose and safe use
AI TRADING ERP manages trading operations: parties, products, warehouses, purchases, sales, returns, receipts, payments, cash/bank, cheques and reports. Use only an administrator-approved deployment connected to the correct company database. Never enter real business records in a developer/test environment.

**Urdu:** AI TRADING ERP mein customers, suppliers, maal, godaam, purchase, sale, returns, receipts, payments, cash/bank, cheques aur reports ka record rakha jata hai. Sirf administrator ke approved system aur sahi company database mein asal business entry karein. Developer ya test system mein asal business ka data na daalein.

## 2. Sign in / لاگ اِن
1. Open the ERP address supplied by your administrator.
2. Enter your assigned username and password; select **Sign in**.
3. The system opens the dashboard when credentials and account status are valid.
4. After eight failed attempts for the same account/address key in a 15-minute window, sign-in is temporarily blocked for 15 minutes. Contact the administrator if you believe the block is mistaken; do not repeatedly retry.
5. Select **Sign out** when leaving a shared computer.

**Urdu:** Administrator ka diya hua ERP address kholein. Apna username aur password likh kar **Sign in** dabayein. Sahi credentials par Dashboard khul jayega. 15 minute ke andar 8 ghalat koshishon par login 15 minute ke liye temporarily block ho sakta hai. Shared computer chhortay waqt **Sign out** zaroor karein.

## 3. Navigation and permissions / Menu aur ijazat
The left menu displays modules available to the signed-in employee. A missing menu item usually means the role has no view permission; ask the Super Admin to review the employee's role. Do not share another employee's login.

**Urdu:** Baen taraf menu mein wohi modules nazar aate hain jin ki ijazat aap ke account ko di gayi ho. Koi menu na aaye to Super Admin se role/permission check karwayein. Kisi doosray employee ka login istemal ya share na karein.

## 4. Master data / Bunyadi records
- **Customers:** create and maintain customer identity and contact details; check the correct party before posting a transaction.
- **Suppliers:** maintain vendor details and payable party records.
- **Order Bookers / Salesmen:** keep the responsible staff member correctly assigned; these records support DSR and settlement reporting.
- **Vehicles:** maintain the vehicle register and select the correct vehicle for dispatch where the sales screen requires it.
- **Inventory:** maintain product and warehouse records. Confirm unit and warehouse before stock transactions.

**Urdu:** Customer aur Supplier ka naam/contact sahi rakhein. Order Booker aur Salesman ko transaction mein sahi select karein. Dispatch ke liye durust Vehicle chunein. Inventory mein product, unit aur warehouse verify karne ke baad hi stock entry karein.

## 5. Sales and sales returns / Sale aur sale return
1. Open **Sales** and verify the customer, invoice date, items, quantities, rates and warehouse.
2. Assign the Order Booker, Salesman and Vehicle as required by the transaction.
3. Review discount and payment/credit details before saving.
4. For a return, use **Sales Returns** and refer to the original sale where the screen provides that link. Enter only physically received goods and the correct quantities.
5. Check stock and party balances after posting. If a transaction is wrong, do not create an unrelated counter-entry without administrator/accountant guidance.

**Urdu:** **Sales** mein customer, date, items, quantity, rate aur warehouse dobara check karein. Order Booker, Salesman aur Vehicle sahi select karein. Discount aur cash/cheque/credit details verify karke save karein. Wapas aane wala maal **Sales Returns** mein asal invoice ke hawalay se enter karein. Sirf waqai receive hua maal likhein. Posting ke baad stock aur customer balance check karein.

## 6. Purchases and purchase returns / Purchase aur purchase return
Enter supplier, bill date/reference, items, quantities, rates and warehouse in **Purchases**. Record supplier returns in **Purchase Returns** against the relevant purchase where supported. Verify stock and supplier balance after posting.

**Urdu:** **Purchases** mein supplier, bill date/number, items, quantity, rate aur warehouse sahi enter karein. Supplier ko wapas kiya gaya maal **Purchase Returns** mein relevant purchase ke hawalay se record karein. Baad mein stock aur supplier balance milayein.

## 7. Receipts, payments, cash, banks and cheques / Wasooli, adaigi aur cash
- Use **Receipts** for customer collections and **Payments** for supplier payments.
- Select the correct Cash/Bank account and payment method; never record a bank receipt as cash.
- Use **Cash & Bank** to review configured accounts, **Cash Book** for date-wise movement and **Cheque Book** for cheque status.
- Record cheque number, bank and date accurately. A cheque is not the same as cleared cash; update its status only when supported evidence is available.
- **Daily Cash Closing** compares counted physical cash with the system figure. Differences must follow the approval workflow; do not silently alter balances.

**Urdu:** Customer se wasooli **Receipts** mein aur supplier ko adaigi **Payments** mein likhein. Sahi Cash ya Bank account chunein; bank ki receipt ko cash na banayein. **Cash Book** mein date-wise hisaab aur **Cheque Book** mein cheque ka status dekhein. Cheque number, bank aur date ghalti ke baghair likhein. Cheque clear hone se pehle usay cash na samjhein. Cash closing mein asal cash gin kar system balance se milayein; farq approval ke zariye resolve karein.

## 8. Reports / Reports ka istemal
- **DSR:** choose the sale date; review parties under each Order Booker. Returns, damage and discount are intended to reduce the net total. Check the selected booker filter before printing.
- **Ageing:** review outstanding customer and supplier balances by original invoice/bill age. Confirm that payment allocation and last payment date are sensible.
- **Profit & Loss:** select the required date range; review income and expenses for that period.
- **Trial Balance / Balance Sheet / General Ledger:** use for accounting review; investigate unexplained differences with the accountant.

**Urdu:** **DSR** mein sale date chunein aur har Order Booker ke neeche parties check karein. Return, damage aur discount net total ko kam karne chahiye. **Ageing** mein customer ki receivable aur supplier ki payable baqi raqam aur invoice/bill ki asal date check karein. **Profit & Loss** mein required date range chunein. Trial Balance, Balance Sheet aur General Ledger accountant ke saath verify karein.

## 9. Important controls / Zaroori ehtiyaat
- Never share passwords or leave a signed-in session unattended.
- Do not delete or modify posted financial records to hide an error; use the approved correction/return process and retain a reason.
- Do not assume Owner Preview/Test Mode is available in this build. Its runtime isolation is still a release blocker; until verified, use a separate non-production database for demonstrations.
- Do not rely on this package for live transactions until production build, database migration, backup/restore and user acceptance testing are signed off.

**Urdu:** Password kisi ko na dein aur khula session na chhorein. Ghalti chupane ke liye posted entry delete/modify na karein; approved correction process aur reason istemal karein. Is build mein Owner Preview/Test Mode ki availability aur Live data se isolation abhi verify nahi hui. Jab tak release testing sign-off na ho, asal business transactions ke liye system istemal na karein.

## 10. Common problems / Aam masail
| Problem | Safe action |
|---|---|
| Login rejected | Check username/password and account activation; after repeated failures wait 15 minutes or contact Super Admin. |
| Module not visible | Ask Super Admin to check role and view permission. |
| Wrong party/item/warehouse | Stop before posting; correct the selection. If already posted, ask the accountant/admin for the approved reversal/correction process. |
| Cash or bank difference | Compare source documents, cash count and bank statement; submit the controlled adjustment for approval. |
| Report looks incomplete | Check date range, booker/warehouse filters and whether source transactions were posted. |

**Urdu:** Login na ho to username/password aur account activation check karein; bar bar ghalat koshish ke baad 15 minute intezar karein. Module na dikhe to permission check karwayein. Ghalat entry post ho chuki ho to khud se chhupi hui adjustment na karein—accountant/Admin se approved correction karwayein. Cash/bank farq ko asal documents aur statement se milayein.
