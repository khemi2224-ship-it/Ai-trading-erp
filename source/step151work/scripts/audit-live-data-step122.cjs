try { require('dotenv').config(); } catch {
  // Minimal .env fallback for environments where npm dependencies are not installed yet.
  const fs=require('fs');
  if(fs.existsSync('.env')) for(const line of fs.readFileSync('.env','utf8').split(/\r?\n/)){
    const m=line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if(m&&!process.env[m[1]]) process.env[m[1]]=m[2].replace(/^(['\"])(.*)\1$/,'$2');
  }
}

// Read-only integrity audit. It never updates, deletes, or repairs business data.
const checks = [
  ['Customer receipt allocations linked to a different customer', `SELECT COUNT(*)::bigint AS issue_count FROM customer_payment_allocations a JOIN customer_receipts r ON r.id=a.customer_receipt_id JOIN sales_invoices i ON i.id=a.sales_invoice_id WHERE a.customer_id<>r.customer_id OR a.customer_id<>i.customer_id`],
  ['Vendor payment allocations linked to a different vendor', `SELECT COUNT(*)::bigint AS issue_count FROM vendor_payment_allocations a JOIN vendor_payments p ON p.id=a.vendor_payment_id JOIN purchase_invoices i ON i.id=a.purchase_invoice_id WHERE a.vendor_id<>p.vendor_id OR a.vendor_id<>i.vendor_id`],
  ['Sales returns whose customer differs from original invoice', `SELECT COUNT(*)::bigint AS issue_count FROM sales_returns r JOIN sales_invoices i ON i.id=r.original_invoice_id WHERE r.customer_id<>i.customer_id`],
  ['Purchase returns whose vendor differs from original purchase', `SELECT COUNT(*)::bigint AS issue_count FROM purchase_returns r JOIN purchase_invoices i ON i.id=r.original_purchase_id WHERE r.vendor_id<>i.vendor_id`],
  ['Customer receipts allocated above receipt amount', `SELECT COUNT(*)::bigint AS issue_count FROM (SELECT r.id FROM customer_receipts r JOIN customer_payment_allocations a ON a.customer_receipt_id=r.id AND a.is_reversed=FALSE GROUP BY r.id,r.amount HAVING SUM(a.allocated_amount)>r.amount+0.01) q`],
  ['Vendor payments allocated above payment amount', `SELECT COUNT(*)::bigint AS issue_count FROM (SELECT p.id FROM vendor_payments p JOIN vendor_payment_allocations a ON a.vendor_payment_id=p.id AND a.is_reversed=FALSE GROUP BY p.id,p.amount HAVING SUM(a.allocated_amount)>p.amount+0.01) q`],
  ['Sales invoices with paid amount above net amount', `SELECT COUNT(*)::bigint AS issue_count FROM sales_invoices WHERE paid_amount>net_amount+0.01 OR initial_paid_amount>net_amount+0.01 OR credited_amount>net_amount+0.01`],
  ['Purchase invoices with paid amount above net amount', `SELECT COUNT(*)::bigint AS issue_count FROM purchase_invoices WHERE paid_amount>net_amount+0.01 OR initial_paid_amount>net_amount+0.01 OR credited_amount>net_amount+0.01`],
  ['Posted sales returns missing journal entry', `SELECT COUNT(*)::bigint AS issue_count FROM sales_returns WHERE status='POSTED' AND journal_id IS NULL`],
  ['Posted purchase returns missing journal entry', `SELECT COUNT(*)::bigint AS issue_count FROM purchase_returns WHERE status='POSTED' AND journal_id IS NULL`],
  ['Posted receipts missing journal entry', `SELECT COUNT(*)::bigint AS issue_count FROM customer_receipts WHERE status='POSTED' AND journal_id IS NULL`],
  ['Posted vendor payments missing journal entry', `SELECT COUNT(*)::bigint AS issue_count FROM vendor_payments WHERE status='POSTED' AND journal_id IS NULL`],
];

(async()=>{
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not configured. No live records were scanned. Set DATABASE_URL in .env, then run: npm run audit:data:step122');
    process.exitCode=2; return;
  }
  let Client; try { ({Client}=require('pg')); } catch { console.error('PostgreSQL driver is not installed. Run npm install in the project folder, then retry.'); process.exitCode=2; return; }
  const client=new Client({connectionString:process.env.DATABASE_URL,ssl:process.env.DATABASE_SSL==='true'?{rejectUnauthorized:false}:undefined});
  try {
    await client.connect();
    await client.query('BEGIN TRANSACTION READ ONLY');
    await client.query('SET LOCAL statement_timeout = 15000');
    const missing=[];
    for(const table of ['customer_payment_allocations','customer_receipts','sales_invoices','vendor_payment_allocations','vendor_payments','purchase_invoices','sales_returns','purchase_returns']) {
      const r=await client.query('SELECT to_regclass($1) AS relation',[`public.${table}`]);
      if(!r.rows[0].relation) missing.push(table);
    }
    if(missing.length) throw new Error(`Required tables not found in public schema: ${missing.join(', ')}`);
    console.log('STEP122 LIVE DATA INTEGRITY AUDIT (READ ONLY)');
    console.log('Database writes: DISABLED');
    let total=0;
    for(const [label,sql] of checks){const result=await client.query(sql);const count=Number(result.rows[0].issue_count);total+=count;console.log(`${count===0?'PASS':'REVIEW'} ${label}: ${count}`);}
    console.log(`Total flagged records/groups: ${total}`);
    console.log(total===0?'No issues detected by these checks.':'Review flagged records before making any correction. No records were changed.');
    await client.query('ROLLBACK');
  } catch(error) {
    try{await client.query('ROLLBACK')}catch{}
    console.error(`LIVE AUDIT FAILED: ${error.message}`); process.exitCode=1;
  } finally { await client.end().catch(()=>{}); }
})();
