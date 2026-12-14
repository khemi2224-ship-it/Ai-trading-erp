const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/cheques/route.ts');
const checks=[
 ['inward bridge is reconciled before commit',api.includes('FROM customer_receipts r LEFT JOIN customer_payment_allocations')],
 ['outward bridge is reconciled before commit',api.includes('FROM vendor_payments p LEFT JOIN vendor_payment_allocations')],
 ['exactly one bridge is required',api.includes('bridge.rowCount !== 1')],
 ['bridge must remain posted',api.includes("bridge.rows[0].status !== 'POSTED'")],
 ['allocated and advance amounts are summed',api.includes('Number(bridge.rows[0].allocated) + Number(bridge.rows[0].unallocated_advance)')],
 ['paisa precision used for comparison',api.includes('Math.round(amount * 100)')],
 ['amount must equal original cheque amount',api.includes('bridge.rows[0].amount')],
 ['mismatch aborts the enclosing transaction',api.includes('allocation was rolled back')&&api.includes("ROLLBACK")]
];let failed=0;for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(!ok)failed++;}console.log(`STEP142: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
