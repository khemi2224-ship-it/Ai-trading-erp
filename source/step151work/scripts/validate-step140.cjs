const fs=require('fs'),path=require('path'); const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/cheques/route.ts'), migration=read('migrations/049_cheque_invoice_fifo_allocation.sql'), schema=read('schema.sql');
const checks=[
 ['cheque has unallocated advance',migration.includes('unallocated_advance NUMERIC(15,2)')],
 ['customer receipt linked to cheque',migration.includes('customer_receipts')&&migration.includes('cheque_id UUID UNIQUE')],
 ['vendor payment linked to cheque',migration.includes('vendor_payments')],
 ['inward cheque creates receipt bridge',api.includes('INSERT INTO customer_receipts')],
 ['outward cheque creates payment bridge',api.includes('INSERT INTO vendor_payments')],
 ['customer invoice FIFO allocations',api.includes('customer_payment_allocations')&&api.includes('ORDER BY invoice_date ASC')],
 ['supplier bill FIFO allocations',api.includes('vendor_payment_allocations')&&api.includes('ORDER BY purchase_date ASC')],
 ['bounce reverses invoice paid amount',api.includes('SET paid_amount=paid_amount-$1')],
 ['bounce reverses advance balance',api.includes('advance_balance=advance_balance-$1')],
 ['receipt/payment bridge is auditable',api.includes('cancellation_reason')&&api.includes('cheque_id')],
 ['baseline schema includes new columns',schema.includes('cheque_id UUID UNIQUE')&&schema.includes('unallocated_advance NUMERIC(15,2)')]
]; let fail=0; for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(!ok)fail++;} console.log(`STEP140: ${checks.length-fail}/${checks.length} passed`);if(fail)process.exit(1);
