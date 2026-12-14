const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const service=read('src/services/paymentReversal.service.ts');
const cheque=read('src/app/api/cheques/route.ts');
const customerRoute=read('src/app/api/customer-receipts/[id]/reverse/route.ts');
const vendorRoute=read('src/app/api/vendor-payments/[id]/reverse/route.ts');
const checks=[
 ['manual reversal locks the source document row',service.includes(`WHERE id=$1 FOR UPDATE`)],
 ['manual reversal rejects cheque-linked receipt/payment',service.includes('if (doc.cheque_id) throw new Error(')],
 ['rejection directs operator to Cheque Register',service.includes('Reverse it from the Cheque Register')],
 ['guard runs before party and accounting mutations',service.indexOf('if (doc.cheque_id)') < service.indexOf('const partyId =')],
 ['customer receipt reverse endpoint uses guarded service',customerRoute.includes('reverseCustomerReceipt(pool,')],
 ['vendor payment reverse endpoint uses guarded service',vendorRoute.includes('reverseVendorPayment(pool,')],
 ['cheque reversal still requires posted inward bridge',cheque.includes("receipt.status!=='POSTED'" )],
 ['cheque reversal still requires posted outward bridge',cheque.includes("payment.status!=='POSTED'")],
 ['cheque reversal marks linked bridge cancelled',cheque.includes("SET status='CANCELLED',cancelled_by=$2,cancelled_at=NOW(),cancellation_reason=$3")]
];let failed=0;for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(!ok)failed++;}console.log(`STEP143: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
