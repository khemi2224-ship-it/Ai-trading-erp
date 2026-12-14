const fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const api=read('src/app/api/bank-reconciliation/[id]/reopen/route.ts');
const list=read('src/app/api/bank-reconciliation/route.ts');
const ui=read('src/components/BankReconciliationManager.tsx');
const migration=read('migrations/051_bank_reconciliation_controlled_reopen.sql');
const checks=[
 ['reopen endpoint requires bank reconciliation edit permission',api.includes("requirePermission('bank-reconciliation', 'edit')")],
 ['reopen requires a meaningful correction reason',api.includes('reason.length < 10')&&api.includes('reason.length > 1000')],
 ['only finalized statements can be reopened once',api.includes("status !== 'FINALIZED'")&&api.includes("status='REOPENED'")],
 ['reopen locks statement and bank account',api.includes('FOR UPDATE')&&api.includes('cash_bank_accounts WHERE id=')],
 ['all original transactions must be released atomically',api.includes('released.rowCount !== txIds.length')&&api.includes("await client.query('BEGIN')")&&api.includes("await client.query('COMMIT')")],
 ['released transactions retain inactive historical statement items',api.includes('SET is_active=FALSE')&&migration.includes('is_active BOOLEAN NOT NULL DEFAULT TRUE')],
 ['correction event records reason, operator, time and affected count',api.includes('INSERT INTO bank_reconciliation_correction_events')&&migration.includes('performed_by UUID')&&migration.includes('performed_at TIMESTAMPTZ')],
 ['reopened statements permit a corrected finalized period while preventing duplicate active periods',migration.includes("WHERE status='FINALIZED'")&&migration.includes("status IN ('FINALIZED','REOPENED')")],
 ['transaction uniqueness applies only to active reconciliation membership',migration.includes('WHERE is_active=TRUE')],
 ['statement history exposes status and active versus historical items',list.includes('active_item_count')&&list.includes('status,')],
 ['UI offers reason-based reopen and shows retained history status',ui.includes('Reopen with reason')&&ui.includes('window.prompt')&&ui.includes('active_item_count')]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP147: ${checks.length-failed}/${checks.length} passed`);if(failed)process.exit(1);
