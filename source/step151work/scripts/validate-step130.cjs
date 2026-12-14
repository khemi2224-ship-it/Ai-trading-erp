const fs=require('fs');
const route=fs.readFileSync('src/app/api/activity-history/summary/route.ts','utf8');
const ui=fs.readFileSync('src/components/ActivityHistoryManager.tsx','utf8');
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const consolidated=pkg.scripts?.['validate:consolidated']||'';
const checks=[
 ['Summary API route exists',fs.existsSync('src/app/api/activity-history/summary/route.ts')],
 ['Audit view permission is enforced',route.includes("requirePermission('audit', 'view')")],
 ['Daily, weekly and monthly periods are allowed',route.includes("['day', 'week', 'month']")],
 ['Invalid period is rejected',route.includes('Period must be day, week or month.')],
 ['Start date validation exists',route.includes("validDate(params.get('dateFrom'), 'start')")],
 ['End date validation exists',route.includes("validDate(params.get('dateTo'), 'end')")],
 ['Reversed date range is rejected',route.includes('dateFrom > dateTo')],
 ['Employee filter is supported',route.includes("params.get('employee')")],
 ['Module filter is supported',route.includes("params.get('module')")],
 ['Legacy audit log is included',route.includes('FROM audit_logs a')],
 ['Business event history is included',route.includes('FROM business_activity_events b')],
 ['Audit review history is included',route.includes('FROM audit_exception_review_events e')],
 ['Missing employee names remain visible',route.includes('Former / unavailable employee')],
 ['Period grouping uses date_trunc',route.includes('date_trunc($5, occurred_at)')],
 ['Total event count is returned',route.includes('COUNT(*)::int AS total_events')],
 ['Active employee count is returned',route.includes('COUNT(DISTINCT actor_name)')],
 ['Insert update delete counts are returned',route.includes("action_type='INSERT'")&&route.includes("action_type='UPDATE'")&&route.includes("action_type='DELETE'")],
 ['Review decisions are counted',route.includes('AS review_decisions')],
 ['Summary result is bounded to 366 periods',route.includes('LIMIT 366')],
 ['Response is read-only and uncached',route.includes('readOnly: true')&&route.includes("'Cache-Control': 'no-store'")],
 ['UI offers daily summary',ui.includes('<option value="day">Daily</option>')],
 ['UI offers weekly summary',ui.includes('<option value="week">Weekly</option>')],
 ['UI offers monthly summary',ui.includes('<option value="month">Monthly</option>')],
 ['UI displays total events',ui.includes('Total events')],
 ['UI displays active employees',ui.includes('Employees</th>')],
 ['UI displays business changes and decisions',ui.includes('Business changes')&&ui.includes('Review decisions')],
 ['UI displays insert update delete totals',ui.includes('Insert / Update / Delete')],
 ['Summary uses current date filters',ui.includes('if(dateFrom)p.set(\'dateFrom\',dateFrom)')&&ui.includes('if(dateTo)p.set(\'dateTo\',dateTo)')],
 ['Summary uses employee and module filters',ui.includes("p.set('employee',employee.trim())")&&ui.includes("p.set('module',module.trim())")],
 ['Summary is refreshed when filters change',ui.includes('useEffect(()=>{void loadSummary();},[loadSummary])')],
 ['STEP130 validation command configured',pkg.scripts?.['validate:step130']==='node scripts/validate-step130.cjs'],
 ['Consolidated validation includes STEP130',consolidated.includes('validate-step130.cjs')]
];
let failed=0;for(const [name,ok] of checks){console.log(`${ok?'PASS':'FAIL'} ${name}`);if(!ok)failed++;}
console.log(`STEP130: ${checks.length-failed}/${checks.length} activity summary checks passed`);if(failed)process.exit(1);
