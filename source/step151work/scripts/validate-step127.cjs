const fs=require('fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const migration=fs.readFileSync('migrations/043_central_activity_history_indexes.sql','utf8');
const route=fs.readFileSync('src/app/api/activity-history/route.ts','utf8');
const component=fs.readFileSync('src/components/ActivityHistoryManager.tsx','utf8');
const page=fs.readFileSync('src/app/(erp)/[module]/page.tsx','utf8');
const layout=fs.readFileSync('src/app/(erp)/layout.tsx','utf8');
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const checks=[
 ['STEP127 migration uses next sequential migration number',fs.existsSync('migrations/043_central_activity_history_indexes.sql')],
 ['Activity log chronological index exists',migration.includes('idx_audit_logs_activity_time')],
 ['Activity log actor index exists',migration.includes('idx_audit_logs_activity_actor_time')],
 ['Activity log entity index exists',migration.includes('idx_audit_logs_activity_entity_time')],
 ['Activity API requires audit view permission',route.includes("requirePermission('audit', 'view')")],
 ['Activity feed combines existing business audit logs',route.includes('FROM audit_logs a')&&route.includes("'BUSINESS'::text AS source")],
 ['Activity feed combines append-only review history',route.includes('FROM audit_exception_review_events e')&&route.includes("'AUDIT_REVIEW'::text AS source")],
 ['Actor name is resolved for review events without dropping deleted users',route.includes('LEFT JOIN users u ON u.id=e.actor_user_id')],
 ['Source filter is validated',route.includes("'BUSINESS_EVENT'")&&route.includes("['ALL', 'BUSINESS', 'BUSINESS_EVENT', 'AUDIT_REVIEW']")],
 ['Search input is bounded',route.includes("slice(0, 120)")],
 ['Screen result limit remains capped at 500',route.includes('format ? 10000 : 500')],
 ['Activity results are read-only',route.includes('readOnly: true')&&!/\b(INSERT INTO|UPDATE\s+audit_logs|DELETE FROM)\b/i.test(route)],
 ['Feed sorted newest first',route.includes('ORDER BY activity.occurred_at DESC')],
 ['API documents incomplete legacy module coverage',route.includes('Database triggers capture INSERT, UPDATE and DELETE')],
 ['Client screen supports source filtering',component.includes('value={source}')&&component.includes('AUDIT_REVIEW')],
 ['Client screen supports employee/module/action search',component.includes('Employee name')&&component.includes('SALES_INVOICES')&&component.includes('All actions')],
 ['Client screen displays actor and timestamp',component.includes('row.actor_name')&&component.includes('row.occurred_at')],
 ['Client screen can inspect before and after values',component.includes('before:row.before_state')&&component.includes('after:row.after_state')],
 ['Central Activity History module is registered',page.includes("'activity-history':{title:'Central Activity History'")],
 ['Central Activity History component is routed',page.includes("module==='activity-history'?<ActivityHistoryManager/>")],
 ['Activity History is included in sidebar navigation',layout.includes("['activity-history','Activity History']")],
 ['STEP127 validation command configured',pkg.scripts?.['validate:step127']==='node scripts/validate-step127.cjs'],
 ['Consolidated validation includes STEP127',consolidated.includes('validate-step127.cjs')],
 ['Migration runner discovers numbered SQL migrations',fs.readFileSync('scripts/migration-utils.cjs','utf8').includes('/^\\d+_[a-z0-9_-]+\\.sql$/i')]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP127: ${checks.length-failed}/${checks.length} central activity-history checks passed`);if(failed)process.exit(1);
