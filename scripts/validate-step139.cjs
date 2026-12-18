const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/cheques/route.ts'),schema=read('schema.sql'),report=read('STEP139-CHEQUE-INVOICE-ALLOCATION-GAP-AUDIT.md');
const checks=[
 ['customer receipt table exists',schema.includes('CREATE TABLE customer_receipts')],
 ['customer allocation table exists',schema.includes('CREATE TABLE customer_payment_allocations')],
 ['vendor payment table exists',schema.includes('CREATE TABLE vendor_payments')],
 ['vendor allocation table exists',schema.includes('CREATE TABLE vendor_payment_allocations')],
 ['cheque API now bridges receipt and payment allocation records',api.includes('customer_payment_allocations')&&api.includes('vendor_payment_allocations')],
 ['cheque API preserves independent cheque journal source',api.includes("sourceType: 'CHEQUE'")],
 ['gap report names invoice ageing impact',report.includes('invoice remains outstanding in ageing')],
 ['gap report requires atomic reversal',report.includes('reverse allocations atomically')],
 ['gap report prohibits live accounting claim',report.includes('do not use cheque lifecycle for live accounting')],
 ['next batch scope includes unallocated advances',report.includes('unallocated advances')]
];let failed=0;for(const [n,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${n}`);if(!ok)failed++;}console.log(`STEP139: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
