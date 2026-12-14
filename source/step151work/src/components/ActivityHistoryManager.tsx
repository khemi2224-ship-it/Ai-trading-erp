'use client';
import { useCallback, useEffect, useState } from 'react';

type Summary = { period_start:string; total_events:number; legacy_events:number; business_events:number; review_events:number; active_employees:number; inserts:number; updates:number; deletes:number; review_decisions:number };
type Activity = { event_id:string; source:string; occurred_at:string; actor_name:string; entity_type:string; entity_id:string; action_type:string; reason:string|null; before_state:unknown; after_state:unknown };
export default function ActivityHistoryManager(){
  const [source,setSource]=useState('ALL'); const [q,setQ]=useState(''); const [employee,setEmployee]=useState('');
  const [module,setModule]=useState(''); const [action,setAction]=useState(''); const [dateFrom,setDateFrom]=useState(''); const [dateTo,setDateTo]=useState('');
  const [rows,setRows]=useState<Activity[]>([]); const [summaryPeriod,setSummaryPeriod]=useState<'day'|'week'|'month'>('day'); const [summaries,setSummaries]=useState<Summary[]>([]); const [summaryLoading,setSummaryLoading]=useState(false); const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const [expanded,setExpanded]=useState('');
  const queryString=useCallback((format='')=>{const p=new URLSearchParams({source,limit:'500',q,employee,module,action});if(dateFrom)p.set('dateFrom',dateFrom);if(dateTo)p.set('dateTo',dateTo);if(format)p.set('format',format);return p.toString();},[source,q,employee,module,action,dateFrom,dateTo]);
  const load=useCallback(async()=>{setLoading(true);setError('');try{const r=await fetch(`/api/activity-history?${queryString()}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Activity history could not be loaded.');setRows(d.activities||[]);}catch(e){setError(e instanceof Error?e.message:'Activity history could not be loaded.');}finally{setLoading(false);}},[queryString]);
  useEffect(()=>{void load();},[load]);
  const loadSummary=useCallback(async()=>{setSummaryLoading(true);try{const p=new URLSearchParams({period:summaryPeriod});if(dateFrom)p.set('dateFrom',dateFrom);if(dateTo)p.set('dateTo',dateTo);if(employee.trim())p.set('employee',employee.trim());if(module.trim())p.set('module',module.trim());const r=await fetch(`/api/activity-history/summary?${p}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Summary could not be loaded.');setSummaries(d.summaries||[]);}catch(e){setError(e instanceof Error?e.message:'Summary could not be loaded.');}finally{setSummaryLoading(false);}},[summaryPeriod,dateFrom,dateTo,employee,module]);
  useEffect(()=>{void loadSummary();},[loadSummary]);
  const exportFile=(format:'csv'|'json')=>{window.location.href=`/api/activity-history?${queryString(format)}`;};
  const clearFilters=()=>{setSource('ALL');setQ('');setEmployee('');setModule('');setAction('');setDateFrom('');setDateTo('');};
  return <section className="audit-dashboard">
    <div className="audit-controls">
      <label>Summary period<select value={summaryPeriod} onChange={e=>setSummaryPeriod(e.target.value as 'day'|'week'|'month')}><option value="day">Daily</option><option value="week">Weekly</option><option value="month">Monthly</option></select></label>
      <label>Activity source<select value={source} onChange={e=>setSource(e.target.value)}><option value="ALL">All available activity</option><option value="BUSINESS">Legacy business audit log</option><option value="BUSINESS_EVENT">All business module changes</option><option value="AUDIT_REVIEW">Audit review history</option></select></label>
      <label>Employee<input value={employee} onChange={e=>setEmployee(e.target.value)} placeholder="Employee name"/></label>
      <label>Module<input value={module} onChange={e=>setModule(e.target.value)} placeholder="e.g. SALES_INVOICES"/></label>
      <label>Action<select value={action} onChange={e=>setAction(e.target.value)}><option value="">All actions</option><option>INSERT</option><option>UPDATE</option><option>DELETE</option><option>CREATED</option><option>APPROVED</option><option>REJECTED</option><option>RESOLVED</option></select></label>
      <label>From date<input type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}/></label>
      <label>To date<input type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)}/></label>
      <label>Search all fields<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Record ID, employee, reason…"/></label>
      <button className="primary-button" onClick={()=>void load()} disabled={loading}>{loading?'Loading…':'Apply filters'}</button>
      <button type="button" onClick={clearFilters}>Clear filters</button>
      <button type="button" onClick={()=>exportFile('csv')}>Export CSV</button>
      <button type="button" onClick={()=>exportFile('json')}>Export JSON</button>
    </div>
    <div className="table-wrap" aria-label="Activity summary"><h3>Daily / Weekly / Monthly Activity Summary</h3>{summaryLoading?<p>Loading summary…</p>:summaries.length===0?<p className="muted">No summary records for this period.</p>:<table><thead><tr><th>Period</th><th>Total events</th><th>Employees</th><th>Business changes</th><th>Review decisions</th><th>Insert / Update / Delete</th></tr></thead><tbody>{summaries.map(row=><tr key={row.period_start}><td>{new Date(row.period_start).toLocaleDateString()}</td><td>{row.total_events}</td><td>{row.active_employees}</td><td>{row.business_events+row.legacy_events}</td><td>{row.review_decisions}</td><td>{row.inserts} / {row.updates} / {row.deletes}</td></tr>)}</tbody></table>}</div>
    <p className="muted">Read-only history. Date range includes the complete end date. Screen results are limited to 500 records; exports are limited to 10,000 records per request.</p>
    {error&&<div className="notice-card" role="alert">{error}</div>}
    {loading?<div className="notice-card">Loading activity…</div>:rows.length===0?<div className="notice-card">No activity records found for this filter.</div>:<div className="table-wrap"><table><thead><tr><th>Date &amp; time</th><th>Employee</th><th>Source</th><th>Module / Record</th><th>Action</th><th>Details</th></tr></thead><tbody>{rows.map(row=><tr key={`${row.source}-${row.event_id}`}><td>{new Date(row.occurred_at).toLocaleString()}</td><td>{row.actor_name}</td><td>{row.source==='BUSINESS'?'Legacy Business':row.source==='BUSINESS_EVENT'?'Business Change':'Audit Review'}</td><td>{row.entity_type}<br/><small>{row.entity_id}</small></td><td>{row.action_type}</td><td><button type="button" onClick={()=>setExpanded(expanded===row.event_id?'':row.event_id)}>{expanded===row.event_id?'Hide':'View'}</button>{expanded===row.event_id&&<pre>{JSON.stringify({reason:row.reason,before:row.before_state,after:row.after_state},null,2)}</pre>}</td></tr>)}</tbody></table></div>}
  </section>;
}
