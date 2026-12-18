const fs=require('fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const audit=fs.readFileSync('scripts/audit-live-data-step122.cjs','utf8');
const schema=fs.readFileSync('schema.sql','utf8');
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const cases=[
 ['Live audit runner exists and uses PostgreSQL client',audit.includes("require('pg')")],
 ['Live audit explicitly starts a read-only transaction',audit.includes('BEGIN TRANSACTION READ ONLY')],
 ['Live audit has a statement timeout',audit.includes('statement_timeout = 15000')],
 ['Live audit never issues data mutation statements',!/(\bINSERT\s+INTO\b|\bUPDATE\s+[a-z_]+\s+SET\b|\bDELETE\s+FROM\b|\bTRUNCATE\b)/i.test(audit)],
 ['Customer allocation party-consistency check exists',audit.includes('a.customer_id<>r.customer_id OR a.customer_id<>i.customer_id')],
 ['Vendor allocation party-consistency check exists',audit.includes('a.vendor_id<>p.vendor_id OR a.vendor_id<>i.vendor_id')],
 ['Sales return original-customer check exists',audit.includes('r.customer_id<>i.customer_id')],
 ['Purchase return original-vendor check exists',audit.includes('r.vendor_id<>i.vendor_id')],
 ['Receipt allocation overrun check exists',audit.includes('SUM(a.allocated_amount)>r.amount+0.01')],
 ['Vendor payment allocation overrun check exists',audit.includes('SUM(a.allocated_amount)>p.amount+0.01')],
 ['Sales invoice payment bounds check exists',audit.includes('paid_amount>net_amount+0.01')],
 ['Posted document journal-link checks exist',audit.includes("status='POSTED' AND journal_id IS NULL")],
 ['Audit checks required source tables before scanning',audit.includes('to_regclass($1)')],
 ['Audit reports missing DATABASE_URL without pretending scan ran',audit.includes('No live records were scanned')],
 ['NPM live audit command is configured',pkg.scripts?.['audit:data:step122']==='node scripts/audit-live-data-step122.cjs'],
 ['Consolidated validation includes STEP122',consolidated.includes('validate-step122.cjs')],
 ['Underlying receipt allocation schema exists',/CREATE TABLE customer_payment_allocations/.test(schema)],
 ['Underlying vendor allocation schema exists',/CREATE TABLE vendor_payment_allocations/.test(schema)],
];
let fail=0;for(const [name,ok] of cases){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)fail++;}
console.log(`STEP122: ${cases.length-fail}/${cases.length} read-only data-audit checks passed`);if(fail)process.exit(1);
