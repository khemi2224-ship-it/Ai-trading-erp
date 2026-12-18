const fs=require('fs');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const migration=fs.readFileSync('migrations/042_audit_exception_review_event_history.sql','utf8');
const route=fs.readFileSync('src/app/api/audit-exceptions/reviews/route.ts','utf8');
const component=fs.readFileSync('src/components/AuditExceptionReviewsManager.tsx','utf8');
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const migrate=fs.readFileSync('scripts/migrate.cjs','utf8');
const migrationUtils=fs.readFileSync('scripts/migration-utils.cjs','utf8');
const checks=[
 ['STEP126 migration is numbered and discoverable',/^042_audit_exception_review_event_history\.sql$/.test('042_audit_exception_review_event_history.sql')&&migrationUtils.includes("/^\\d+_[a-z0-9_-]+\\.sql$/i")],
 ['Append-only event table is created',migration.includes('CREATE TABLE IF NOT EXISTS public.audit_exception_review_events')],
 ['History references its review case with RESTRICT',migration.includes('review_id UUID NOT NULL REFERENCES public.audit_exception_reviews(id) ON DELETE RESTRICT')],
 ['History references a real actor user',migration.includes('actor_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT')],
 ['Event types are constrained',migration.includes("IN ('CREATED','APPROVED','REJECTED','RESOLVED','UPDATED')")],
 ['History includes before and after JSON snapshots',migration.includes('before_state JSONB')&&migration.includes('after_state JSONB')],
 ['History has chronological review index',migration.includes('idx_audit_review_events_review_time')],
 ['History has actor index',migration.includes('idx_audit_review_events_actor_time')],
 ['Creation is captured automatically by trigger',migration.includes("event_name := 'CREATED'")&&migration.includes('AFTER INSERT OR UPDATE')],
 ['Approval event captures reviewer identity',migration.includes("event_name := 'APPROVED'; actor := NEW.reviewed_by")],
 ['Rejection event captures reviewer identity',migration.includes("event_name := 'REJECTED'; actor := NEW.reviewed_by")],
 ['Resolution event captures resolver identity',migration.includes("event_name := 'RESOLVED'; actor := NEW.resolved_by")],
 ['Trigger records before and after lifecycle metadata',migration.includes("'status',OLD.status")&&migration.includes("'status',NEW.status")],
 ['History mutation is rejected by database trigger',migration.includes('prevent_audit_exception_review_event_mutation')&&migration.includes('BEFORE UPDATE OR DELETE')&&migration.includes('append-only')],
 ['History API requires audit view permission',route.includes("await requirePermission('audit', 'view')")],
 ['History API validates review UUID',route.includes("if (!/^[0-9a-f-]{36}$/i.test(historyId))")],
 ['History API returns bounded chronological events',route.includes('ORDER BY e.occurred_at DESC,e.id DESC')&&route.includes('LIMIT 200')],
 ['History API joins actor display name',route.includes('u.full_name AS actor_name')],
 ['Review UI loads history on demand',component.includes('historyId=${encodeURIComponent(row.id)}')],
 ['Review UI displays event actor and timestamp',component.includes('event.actor_name')&&component.includes('event.occurred_at')],
 ['Review UI exposes a history toggle per case',component.includes('View complete history')&&component.includes('Hide history')],
 ['STEP126 validation command configured',pkg.scripts?.['validate:step126']==='node scripts/validate-step126.cjs'],
 ['Consolidated validation includes STEP126',consolidated.includes('validate-step126.cjs')],
 ['No source business transaction mutation added',!/(UPDATE|DELETE FROM|INSERT INTO)\s+(sales_invoices|purchase_invoices|sales_returns|purchase_returns|customer_receipts|vendor_payments|products|stock_ledger|journal_entries)\b/i.test(route)]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP126: ${checks.length-failed}/${checks.length} audit-history checks passed`);if(failed)process.exit(1);
