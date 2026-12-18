const fs=require('fs');
const read=p=>fs.existsSync(p)?fs.readFileSync(p,'utf8'):'';
const route=read('src/app/(erp)/[module]/page.tsx');
const nav=read('src/app/(erp)/layout.tsx');
const cases=[
 ['Sales invoice manager is routed',route.includes("module==='sales'?<SalesInvoiceManager/>")&&fs.existsSync('src/components/SalesInvoiceManager.tsx')],
 ['Sales API exists',fs.existsSync('src/app/api/sales/route.ts')],
 ['Sales return manager and API exist',route.includes("module==='sales-returns'?<SalesReturnsManager/>")&&fs.existsSync('src/app/api/sales-returns/route.ts')],
 ['Purchase manager and API exist',route.includes("module==='purchases'?<PurchaseInvoiceManager/>")&&fs.existsSync('src/app/api/purchases/route.ts')],
 ['Purchase return manager and API exist',route.includes("module==='purchase-returns'?<PurchaseReturnsManager/>")&&fs.existsSync('src/app/api/purchase-returns/route.ts')],
 ['Customer master manager and API exist',route.includes("module==='customers'?<CustomersManager/>")&&fs.existsSync('src/app/api/customers/route.ts')],
 ['Vendor master manager and API exist',route.includes("module==='vendors'?<VendorsManager/>")&&fs.existsSync('src/app/api/vendors/route.ts')],
 ['Order Booker and Salesman masters are routed',route.includes('kind="order-bookers"')&&route.includes('kind="salesmen"')&&fs.existsSync('src/app/api/staff/route.ts')],
 ['Vehicle master and API exist',route.includes("module==='vehicles'?<VehiclesManager/>")&&fs.existsSync('src/app/api/vehicles/route.ts')],
 ['Inventory manager and API exist',route.includes("module==='inventory'?<InventoryManager/>")&&fs.existsSync('src/app/api/inventory/route.ts')],
 ['Stock operations manager and API exist',route.includes("module==='stock-operations'?<StockOperationsManager/>")&&fs.existsSync('src/app/api/stock-operations/route.ts')],
 ['Customer receipt manager and API exist',route.includes("module==='receipts'?<CustomerReceiptsManager/>")&&fs.existsSync('src/app/api/customer-receipts/route.ts')],
 ['Vendor payment manager and API exist',route.includes("module==='payments'?<VendorPaymentsManager/>")&&fs.existsSync('src/app/api/vendor-payments/route.ts')],
 ['Ageing manager and API exist',route.includes("module==='ageing'?<AgeingManager/>")&&fs.existsSync('src/app/api/ageing/route.ts')],
 ['DSR manager and API exist',route.includes("module==='dsr'?<DsrManager/>")&&fs.existsSync('src/app/api/reports/dsr/route.ts')],
 ['Profit and Loss manager and API exist',route.includes("module==='profit-loss'?<ProfitLossManager/>")&&fs.existsSync('src/app/api/reports/profit-loss/route.ts')],
 ['Cash Book manager and API exist',route.includes("module==='cash-book'?<CashBookManager/>")&&fs.existsSync('src/app/api/cash-book/route.ts')],
 ['Cash and Bank manager and API exist',route.includes("module==='cash-bank'?<CashBankManager/>")&&fs.existsSync('src/app/api/cash-bank/route.ts')],
 ['Cheque manager and API exist',route.includes("module==='cheques'?<ChequesManager/>")&&fs.existsSync('src/app/api/cheques/route.ts')],
 ['Chart of Accounts and General Ledger manager/API exist',route.includes("module==='general-ledger'?<GeneralLedgerManager/>")&&fs.existsSync('src/app/api/general-ledger/route.ts')],
 ['Journal Voucher manager and API exist',route.includes("module==='journal-vouchers'?<JournalVouchersManager/>")&&fs.existsSync('src/app/api/journal-vouchers/route.ts')],
 ['Trial Balance manager and API exist',route.includes("module==='trial-balance'?<TrialBalanceManager/>")&&fs.existsSync('src/app/api/trial-balance/route.ts')],
 ['Balance Sheet manager and API exist',route.includes("module==='balance-sheet'?<BalanceSheetManager/>")&&fs.existsSync('src/app/api/balance-sheet/route.ts')],
 ['Expenses manager and API exist',route.includes("module==='expenses'?<ExpensesManager/>")&&fs.existsSync('src/app/api/expenses/route.ts')],
 ['User and company settings managers are routed',route.includes('<CompanySettingsManager/>')&&route.includes('<UserManagementManager/>')&&fs.existsSync('src/app/api/settings/company/route.ts')],
 ['Reconciliation audit dashboard is routed',route.includes('<ReconciliationAuditDashboard/>')&&fs.existsSync('src/components/ReconciliationAuditDashboard.tsx')],
 ['DSR return/damage/discount logic has dedicated validation',fs.existsSync('scripts/validate-step86.cjs')&&fs.existsSync('scripts/validate-step87.cjs')&&fs.existsSync('STEP49-DSR-RETURN-DAMAGE-DATE-FIX.md')],
 ['FIFO receipt and vendor payment safeguards have validation',fs.existsSync('scripts/validate-step94.cjs')&&fs.existsSync('scripts/validate-step93.cjs')],
 ['Cheque module has dedicated validation',fs.existsSync('scripts/validate-cheque-module.cjs')],
 ['Inventory valuation and return safeguards have validation',fs.existsSync('scripts/validate-step103.cjs')&&fs.existsSync('scripts/validate-step107.cjs')&&fs.existsSync('scripts/validate-step108.cjs')],
 ['Read-only reconciliation endpoints remain present',fs.existsSync('src/app/api/cash-bank/reconciliation/route.ts')&&fs.existsSync('src/app/api/party-ledger/reconciliation/route.ts')&&fs.existsSync('src/app/api/inventory/accounting-reconciliation/route.ts')],
 ['Production build command exists',JSON.parse(read('package.json')||'{}').scripts?.build==='next build'],
];
let failed=0;for(const [name,ok] of cases){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP120: ${cases.length-failed}/${cases.length} static coverage checks passed`);if(failed)process.exit(1);
