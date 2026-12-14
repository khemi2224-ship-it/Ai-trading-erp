const fs=require('fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const migration=fs.readFileSync('migrations/041_audit_exception_review_workflow.sql','utf8');
const route=fs.readFileSync('src/app/api/audit-exceptions/reviews/route.ts','utf8');
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const component=fs.readFileSync('src/components/AuditExceptionReviewsManager.tsx','utf8');
const users=fs.readFileSync('src/app/api/users/route.ts','utf8');
const modulePage=fs.readFileSync('src/app/(erp)/[module]/page.tsx','utf8');
const erpLayout=fs.readFileSync('src/app/(erp)/layout.tsx','utf8');
const cases=[
 ['STEP124 migration exists and creates review cases',migration.includes('CREATE TABLE IF NOT EXISTS public.audit_exception_reviews')],
 ['Review cases reference submitting user',migration.includes('submitted_by UUID NOT NULL REFERENCES public.users(id)')],
 ['Review cases reference reviewer and resolver',migration.includes('reviewed_by UUID REFERENCES public.users(id)')&&migration.includes('resolved_by UUID REFERENCES public.users(id)')],
 ['Only supported severities are allowed',migration.includes("IN ('INFO','WARNING','CRITICAL')")],
 ['Review lifecycle states are constrained',migration.includes("IN ('PENDING','APPROVED','REJECTED','RESOLVED')")],
 ['Database enforces valid lifecycle metadata',migration.includes('audit_exception_review_decision_consistency')],
 ['Database enforces four-eyes rule',migration.includes('reviewed_by <> submitted_by')],
 ['Duplicate pending cases are prevented',migration.includes("WHERE status = 'PENDING'")],
 ['Review API requires view permission',route.includes("requirePermission('audit', 'view')")],
 ['Review API requires create permission',route.includes("requirePermission('audit', 'create')")],
 ['Review API requires approve permission',route.includes("requirePermission('audit', 'approve')")],
 ['Only known STEP123 check codes can be submitted',route.includes('const CHECK_CODES = new Set')&&route.includes('POSTED_VENDOR_PAYMENT_NO_JOURNAL')],
 ['Snapshot must be a bounded JSON object',route.includes('JSON.stringify(snapshot).length > 20000')],
 ['API submission never changes source records',route.includes('sourceRecordChanged: false')],
 ['Only pending cases can be approved or rejected',route.includes("status='PENDING' AND submitted_by<>$2")],
 ['Submitter cannot approve own case',route.includes('Four-eyes rule: submitter cannot approve or reject their own case.')],
 ['Rejection requires a reason',route.includes("decision === 'REJECTED' && !note")],
 ['Only approved cases can be marked resolved',route.includes("status='APPROVED'")&&route.includes("status='RESOLVED'")],
 ['Review updates use a database transaction',route.includes("client.query('BEGIN')")&&route.includes("client.query('COMMIT')")&&route.includes("client.query('ROLLBACK')")],
 ['API uses parameterized SQL',route.includes('VALUES($1,$2,$3,$4,$5::jsonb,$6)')&&route.includes('WHERE id=$1')],
 ['NPM validation command configured',pkg.scripts?.['validate:step124']==='node scripts/validate-step124.cjs'],
 ['Consolidated validation includes STEP124',consolidated.includes('validate-step124.cjs')],
 ['No source business table mutation in review route',!/(UPDATE|DELETE FROM|INSERT INTO)\s+(sales_invoices|purchase_invoices|sales_returns|purchase_returns|customer_receipts|vendor_payments)\b/i.test(route)],
 ['Audit permission is available in employee permission editor',users.includes("'audit'")],
 ['Audit review page is connected to module routing',modulePage.includes('AuditExceptionReviewsManager')&&modulePage.includes("module==='audit'?")],
 ['Audit Reviews navigation entry is present',erpLayout.includes("['audit','Audit Reviews']")],
 ['Review UI supports pending/approved/rejected/resolved filters',component.includes('value=\"PENDING\"')&&component.includes('value=\"RESOLVED\"')],
 ['Review UI requires confirmation and rejection reason',component.includes('window.confirm')&&component.includes('window.prompt')],
 ['Review UI warns that source transactions are not changed',component.includes('does not edit or repair the original')],
 ['Review UI supports approve, reject and close actions',component.includes("decide(row,'APPROVED')")&&component.includes("decide(row,'REJECTED')")&&component.includes("decide(row,'RESOLVED')")],
];
let failed=0;for(const [name,ok] of cases){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP124: ${cases.length-failed}/${cases.length} review-workflow checks passed`);if(failed)process.exit(1);
