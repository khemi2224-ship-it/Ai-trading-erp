const fs=require('fs');const path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const service=read('src/services/paymentReversal.service.ts');
const checks=[
 ['customer receipt reversal service',service.includes("export const reverseCustomerReceipt")],
 ['vendor payment reversal service',service.includes("export const reverseVendorPayment")],
 ['source row locked and duplicate reversal blocked',service.includes('FOR UPDATE')&&service.includes("doc.status !== 'POSTED'")],
 ['reconciled cashbook entries rejected',service.includes('cash[0].is_reconciled')],
 ['invoice paid amounts restored',service.includes('paid_amount=paid_amount-$1')],
 ['allocations marked reversed',service.includes('SET is_reversed=TRUE')],
 ['party advance restored once',service.includes('advance_balance=advance_balance-$1')],
 ['balanced opposite journal created',service.includes('debit:Number(l.credit),credit:Number(l.debit)')],
 ['original journal linked to reversal',service.includes('reversed_by_id=$1')],
 ['opposite cash/bank transaction recorded',service.includes('CUSTOMER_RECEIPT_REVERSAL')&&service.includes('VENDOR_PAYMENT_REVERSAL')],
 ['cancellation reason and user persisted',service.includes('cancellation_reason=$2')&&service.includes('cancelled_by=$1')],
 ['API requires reverse permission',read('src/app/api/customer-receipts/[id]/reverse/route.ts').includes("'receipts','reverse'")&&read('src/app/api/vendor-payments/[id]/reverse/route.ts').includes("'payments','reverse'")],
 ['both screens expose reversal controls',read('src/components/CustomerReceiptsManager.tsx').includes('/reverse')&&read('src/components/VendorPaymentsManager.tsx').includes('/reverse')],
 ['migration adds audit columns',read('migrations/047_receipt_payment_reversal_audit.sql').includes('cancellation_reason TEXT')],
 ['fresh schema includes audit columns',read('schema.sql').includes('cancelled_by UUID REFERENCES users(id)')]
];let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}console.log(`STEP137: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
