'use client';
import { useCallback, useEffect, useState } from 'react';

type ReviewEvent = { id:number; event_type:string; occurred_at:string; before_state:Record<string,unknown>|null; after_state:Record<string,unknown>; actor_name:string };
type Review = { id:string; check_code:string; source_record_id:string; document_number:string|null; severity:string; snapshot:Record<string,unknown>; status:string; submitted_at:string; reviewed_at:string|null; decision_note:string|null; submitted_by_name:string; reviewed_by_name:string|null };
export default function AuditExceptionReviewsManager(){
  const [status,setStatus]=useState('PENDING'); const [rows,setRows]=useState<Review[]>([]); const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const [busy,setBusy]=useState(''); const [history,setHistory]=useState<Record<string,ReviewEvent[]>>({}); const [historyBusy,setHistoryBusy]=useState('');
  const load=useCallback(async()=>{setLoading(true);setError('');try{const r=await fetch(`/api/audit-exceptions/reviews?status=${status}&limit=200`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Review list could not be loaded.');setRows(d.reviews||[]);}catch(e){setError(e instanceof Error?e.message:'Unable to load review cases.');}finally{setLoading(false);}},[status]);
  useEffect(()=>{void load();},[load]);
  async function showHistory(row:Review){
    if(history[row.id]){setHistory(current=>{const next={...current};delete next[row.id];return next;});return;}
    setHistoryBusy(row.id);setError('');try{const r=await fetch(`/api/audit-exceptions/reviews?historyId=${encodeURIComponent(row.id)}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'History could not be loaded.');setHistory(current=>({...current,[row.id]:d.history||[]}));}catch(e){setError(e instanceof Error?e.message:'History could not be loaded.');}finally{setHistoryBusy('');}
  }
  async function decide(row:Review,decision:'APPROVED'|'REJECTED'|'RESOLVED'){
    const note=decision==='REJECTED'?window.prompt('Rejection reason (required):'):null;if(decision==='REJECTED'&&!note?.trim())return;
    if(!window.confirm(decision==='RESOLVED'?'Close this approved review case? Confirm the underlying issue was fixed separately. The source transaction will not be changed.':`Confirm ${decision.toLowerCase()} for this audit case?`))return;
    setBusy(row.id);setError('');try{const r=await fetch('/api/audit-exceptions/reviews',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:row.id,decision,note})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Decision could not be saved.');await load();}catch(e){setError(e instanceof Error?e.message:'Decision could not be saved.');}finally{setBusy('');}
  }
  return <section className="audit-dashboard">
    <div className="audit-controls"><label>Review status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="PENDING">Pending</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="RESOLVED">Resolved</option><option value="ALL">All cases</option></select></label><button className="primary-button" onClick={()=>void load()} disabled={loading}>{loading?'Loading…':'Refresh'}</button></div>
    <p className="muted">Review approval does not edit or repair the original customer, supplier, stock or accounting transaction. Corrections require a separate authorized process.</p>
    {error&&<div className="notice-card" role="alert">{error}</div>}
    {loading?<div className="notice-card">Loading review cases…</div>:rows.length===0?<div className="notice-card">No review cases found for this status.</div>:<div className="audit-grid">{rows.map(row=><article className="audit-card notice-card" key={row.id}>
      <div className="audit-card-head"><h2>{row.check_code.replaceAll('_',' ')}</h2><span className="audit-status">{row.status}</span></div>
      <p><b>Source record:</b> {row.source_record_id}</p>{row.document_number&&<p><b>Document:</b> {row.document_number}</p>}
      <p><b>Severity:</b> {row.severity} · <b>Submitted by:</b> {row.submitted_by_name}</p><p><b>Submitted:</b> {new Date(row.submitted_at).toLocaleString()}</p>
      <details><summary>Exception snapshot</summary><pre>{JSON.stringify(row.snapshot,null,2)}</pre></details>
      {row.decision_note&&<p><b>Decision note:</b> {row.decision_note}</p>}
      <div className="audit-detail-actions"><button disabled={historyBusy===row.id} onClick={()=>void showHistory(row)}>{historyBusy===row.id?'Loading history…':history[row.id]?'Hide history':'View complete history'}</button></div>
      {history[row.id]&&<div className="audit-history" aria-label="Review event history">{history[row.id].length===0?<p>No history events found.</p>:history[row.id].map(event=><div className="audit-history-event" key={event.id}><b>{event.event_type}</b> · {event.actor_name} · {new Date(event.occurred_at).toLocaleString()}<pre>{JSON.stringify(event.after_state,null,2)}</pre></div>)}</div>}
      <div className="audit-detail-actions">{row.status==='PENDING'&&<><button disabled={busy===row.id} onClick={()=>void decide(row,'APPROVED')}>Approve</button><button disabled={busy===row.id} onClick={()=>void decide(row,'REJECTED')}>Reject</button></>}{row.status==='APPROVED'&&<button disabled={busy===row.id} onClick={()=>void decide(row,'RESOLVED')}>Close review case (fix verified)</button>}</div>
    </article>)}</div>}
  </section>;
}
