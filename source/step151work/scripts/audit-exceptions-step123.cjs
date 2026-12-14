try { require('dotenv').config(); } catch {
  const fs=require('fs');
  if(fs.existsSync('.env')) for(const line of fs.readFileSync('.env','utf8').split(/\r?\n/)) {
    const m=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if(m&&!process.env[m[1]]) process.env[m[1]]=m[2].replace(/^(['"])(.*)\1$/,'$2');
  }
}
const fs=require('fs');
const path=require('path');
const LIMIT=500;
const checks=[
 ['CUSTOMER_ALLOCATION_PARTY_MISMATCH','Customer receipt allocation party does not match receipt and invoice',`SELECT a.id AS record_id,r.receipt_number AS document_number,i.invoice_number AS related_document, a.customer_id::text AS allocation_party,r.customer_id::text AS receipt_party,i.customer_id::text AS invoice_party,a.allocated_amount::text AS amount FROM customer_payment_allocations a JOIN customer_receipts r ON r.id=a.customer_receipt_id JOIN sales_invoices i ON i.id=a.sales_invoice_id WHERE a.is_reversed=FALSE AND (a.customer_id<>r.customer_id OR a.customer_id<>i.customer_id) ORDER BY r.receipt_date,a.id LIMIT ${LIMIT+1}`],
 ['VENDOR_ALLOCATION_PARTY_MISMATCH','Vendor payment allocation party does not match payment and bill',`SELECT a.id AS record_id,p.payment_number AS document_number,i.purchase_number AS related_document,a.vendor_id::text AS allocation_party,p.vendor_id::text AS payment_party,i.vendor_id::text AS bill_party,a.allocated_amount::text AS amount FROM vendor_payment_allocations a JOIN vendor_payments p ON p.id=a.vendor_payment_id JOIN purchase_invoices i ON i.id=a.purchase_invoice_id WHERE a.is_reversed=FALSE AND (a.vendor_id<>p.vendor_id OR a.vendor_id<>i.vendor_id) ORDER BY p.payment_date,a.id LIMIT ${LIMIT+1}`],
 ['SALES_RETURN_CUSTOMER_MISMATCH','Sales return customer differs from original invoice customer',`SELECT r.id AS record_id,r.return_number AS document_number,i.invoice_number AS related_document,r.customer_id::text AS return_party,i.customer_id::text AS original_party,r.total_amount::text AS amount FROM sales_returns r JOIN sales_invoices i ON i.id=r.original_invoice_id WHERE r.customer_id<>i.customer_id ORDER BY r.return_date,r.id LIMIT ${LIMIT+1}`],
 ['PURCHASE_RETURN_VENDOR_MISMATCH','Purchase return vendor differs from original bill vendor',`SELECT r.id AS record_id,r.return_number AS document_number,i.purchase_number AS related_document,r.vendor_id::text AS return_party,i.vendor_id::text AS original_party,r.total_amount::text AS amount FROM purchase_returns r JOIN purchase_invoices i ON i.id=r.original_purchase_id WHERE r.vendor_id<>i.vendor_id ORDER BY r.return_date,r.id LIMIT ${LIMIT+1}`],
 ['RECEIPT_ALLOCATION_OVER_LIMIT','Active allocations exceed customer receipt amount',`SELECT r.id AS record_id,r.receipt_number AS document_number,NULL::text AS related_document,r.amount::text AS document_amount,SUM(a.allocated_amount)::text AS allocated_amount,(SUM(a.allocated_amount)-r.amount)::text AS excess_amount FROM customer_receipts r JOIN customer_payment_allocations a ON a.customer_receipt_id=r.id AND a.is_reversed=FALSE GROUP BY r.id,r.receipt_number,r.amount HAVING SUM(a.allocated_amount)>r.amount+0.01 ORDER BY r.receipt_date,r.id LIMIT ${LIMIT+1}`],
 ['VENDOR_PAYMENT_ALLOCATION_OVER_LIMIT','Active allocations exceed vendor payment amount',`SELECT p.id AS record_id,p.payment_number AS document_number,NULL::text AS related_document,p.amount::text AS document_amount,SUM(a.allocated_amount)::text AS allocated_amount,(SUM(a.allocated_amount)-p.amount)::text AS excess_amount FROM vendor_payments p JOIN vendor_payment_allocations a ON a.vendor_payment_id=p.id AND a.is_reversed=FALSE GROUP BY p.id,p.payment_number,p.amount HAVING SUM(a.allocated_amount)>p.amount+0.01 ORDER BY p.payment_date,p.id LIMIT ${LIMIT+1}`],
 ['SALES_INVOICE_PAID_OVER_NET','Sales invoice payment fields exceed invoice net amount',`SELECT id AS record_id,invoice_number AS document_number,NULL::text AS related_document,net_amount::text AS net_amount,paid_amount::text AS paid_amount,initial_paid_amount::text AS initial_paid_amount,credited_amount::text AS credited_amount FROM sales_invoices WHERE paid_amount>net_amount+0.01 OR initial_paid_amount>net_amount+0.01 OR credited_amount>net_amount+0.01 ORDER BY invoice_date,id LIMIT ${LIMIT+1}`],
 ['PURCHASE_INVOICE_PAID_OVER_NET','Purchase invoice payment fields exceed bill net amount',`SELECT id AS record_id,purchase_number AS document_number,NULL::text AS related_document,net_amount::text AS net_amount,paid_amount::text AS paid_amount,initial_paid_amount::text AS initial_paid_amount,credited_amount::text AS credited_amount FROM purchase_invoices WHERE paid_amount>net_amount+0.01 OR initial_paid_amount>net_amount+0.01 OR credited_amount>net_amount+0.01 ORDER BY purchase_date,id LIMIT ${LIMIT+1}`],
 ['POSTED_SALES_RETURN_NO_JOURNAL','Posted sales return has no journal entry',`SELECT id AS record_id,return_number AS document_number,original_invoice_id::text AS related_document,total_amount::text AS amount,status FROM sales_returns WHERE status='POSTED' AND journal_id IS NULL ORDER BY return_date,id LIMIT ${LIMIT+1}`],
 ['POSTED_PURCHASE_RETURN_NO_JOURNAL','Posted purchase return has no journal entry',`SELECT id AS record_id,return_number AS document_number,original_purchase_id::text AS related_document,total_amount::text AS amount,status FROM purchase_returns WHERE status='POSTED' AND journal_id IS NULL ORDER BY return_date,id LIMIT ${LIMIT+1}`],
 ['POSTED_RECEIPT_NO_JOURNAL','Posted customer receipt has no journal entry',`SELECT id AS record_id,receipt_number AS document_number,customer_id::text AS related_document,amount::text AS amount,status FROM customer_receipts WHERE status='POSTED' AND journal_id IS NULL ORDER BY receipt_date,id LIMIT ${LIMIT+1}`],
 ['POSTED_VENDOR_PAYMENT_NO_JOURNAL','Posted vendor payment has no journal entry',`SELECT id AS record_id,payment_number AS document_number,vendor_id::text AS related_document,amount::text AS amount,status FROM vendor_payments WHERE status='POSTED' AND journal_id IS NULL ORDER BY payment_date,id LIMIT ${LIMIT+1}`]
];
function csvCell(v){const s=v==null?'':String(v);return '"'+s.replace(/"/g,'""')+'"';}
(async()=>{
 if(!process.env.DATABASE_URL){console.error('DATABASE_URL is not configured. No live records were scanned. Set DATABASE_URL in .env and run: npm run audit:data:step123');process.exitCode=2;return;}
 let Client;try{({Client}=require('pg'));}catch{console.error('PostgreSQL driver missing. Run npm install, then retry.');process.exitCode=2;return;}
 const client=new Client({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:false}:undefined});
 try{
  await client.connect();await client.query('BEGIN TRANSACTION READ ONLY');await client.query('SET LOCAL statement_timeout = 20000');
  const required=['customer_payment_allocations','customer_receipts','sales_invoices','vendor_payment_allocations','vendor_payments','purchase_invoices','sales_returns','purchase_returns'];
  const missing=[];for(const t of required){const q=await client.query('SELECT to_regclass($1) AS relation',[`public.${t}`]);if(!q.rows[0].relation)missing.push(t);}
  if(missing.length)throw new Error(`Required tables missing from public schema: ${missing.join(', ')}`);
  const results=[];let total=0,truncated=false;
  for(const [code,title,sql] of checks){const q=await client.query(sql);const wasTruncated=q.rows.length>LIMIT;const rows=q.rows.slice(0,LIMIT);truncated ||= wasTruncated;total+=rows.length;results.push({code,title,issue_count:wasTruncated?`${LIMIT}+`:rows.length,rows,truncated:wasTruncated});console.log(`${rows.length===0&&!wasTruncated?'PASS':'REVIEW'} ${code}: ${wasTruncated?`${LIMIT}+ (display capped)`:rows.length}`);}
  await client.query('ROLLBACK');
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');const outDir=path.join('reports','data-integrity');fs.mkdirSync(outDir,{recursive:true});
  const report={report_type:'AI TRADING ERP data integrity exceptions',step:123,generated_at:new Date().toISOString(),database_writes:false,checks_run:checks.length,flagged_records_at_least:total,display_limit_per_check:LIMIT,truncated,results};
  const jsonPath=path.join(outDir,`step123-exceptions-${stamp}.json`);const csvPath=path.join(outDir,`step123-exceptions-${stamp}.csv`);
  fs.writeFileSync(jsonPath,JSON.stringify(report,null,2)+'\n');
  const all=results.flatMap(x=>x.rows.map(r=>({check_code:x.code,check_title:x.title,...r})));const headers=[...new Set(all.flatMap(x=>Object.keys(x)))];
  fs.writeFileSync(csvPath,[headers.map(csvCell).join(','),...all.map(row=>headers.map(h=>csvCell(row[h])).join(','))].join('\r\n')+'\r\n');
  console.log(`\nSTEP123 report complete. Checks: ${checks.length}; flagged records shown: ${total}; capped: ${truncated?'YES':'NO'}`);console.log(`JSON: ${jsonPath}`);console.log(`CSV: ${csvPath}`);console.log('No business records were changed.');
 }catch(e){try{await client.query('ROLLBACK')}catch{}console.error(`STEP123 AUDIT FAILED: ${e.message}`);process.exitCode=1;}finally{await client.end().catch(()=>{});}
})();
