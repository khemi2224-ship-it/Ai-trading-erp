'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type Customer = { id:string; customer_code:string; customer_name:string; owner_name:string|null; mobile_number:string|null; area:string|null; address:string|null; opening_balance:string; credit_limit:string; advance_balance:string; is_active:boolean };
const empty = { customerCode:'', customerName:'', ownerName:'', mobileNumber:'', area:'', address:'', openingBalance:'0', creditLimit:'0', remarks:'' };

export default function CustomersManager() {
  const [items,setItems] = useState<Customer[]>([]);
  const [form,setForm] = useState(empty);
  const [query,setQuery] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const load = useCallback(async (q='') => {
    const res = await fetch(`/api/customers?q=${encodeURIComponent(q)}`,{cache:'no-store'});
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Customers could not be loaded.');
    setItems(data.customers);
  },[]);
  useEffect(()=>{ load().catch(e=>setError(e.message)); },[load]);
  async function save(e:FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const res=await fetch('/api/customers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)});
      const data=await res.json(); if(!res.ok) throw new Error(data.error || 'Save failed.');
      setForm(empty); await load(query);
    } catch(e) { setError(e instanceof Error?e.message:'Save failed.'); }
    finally { setBusy(false); }
  }
  async function toggle(c:Customer) {
    setError('');
    try { const res=await fetch('/api/customers',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:c.id,isActive:!c.is_active})}); const data=await res.json(); if(!res.ok) throw new Error(data.error||'Update failed.'); await load(query); }
    catch(e) { setError(e instanceof Error?e.message:'Update failed.'); }
  }
  return <div className="customer-workspace">
    <section className="notice-card customer-form-card"><h2>Add Customer</h2><p className="muted">Customer code can be entered manually or generated automatically. Existing transactions remain linked to this customer.</p>
      <form className="customer-form" onSubmit={save}>
        <label>Customer Name *<input required value={form.customerName} onChange={e=>setForm({...form,customerName:e.target.value})}/></label>
        <label>Customer Code (optional)<input value={form.customerCode} onChange={e=>setForm({...form,customerCode:e.target.value})} placeholder="Auto generate"/></label>
        <label>Owner Name<input value={form.ownerName} onChange={e=>setForm({...form,ownerName:e.target.value})}/></label>
        <label>Contact Number<input value={form.mobileNumber} onChange={e=>setForm({...form,mobileNumber:e.target.value})}/></label>
        <label>Area<input value={form.area} onChange={e=>setForm({...form,area:e.target.value})}/></label>
        <label>Address / Location<input value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/></label>
        <label>Opening Balance (PKR)<input type="number" step="0.01" value={form.openingBalance} onChange={e=>setForm({...form,openingBalance:e.target.value})}/></label>
        <label>Credit Limit (PKR)<input type="number" min="0" step="0.01" value={form.creditLimit} onChange={e=>setForm({...form,creditLimit:e.target.value})}/></label>
        <label className="wide-field">Remarks<input value={form.remarks} onChange={e=>setForm({...form,remarks:e.target.value})}/></label>
        <div className="wide-field"><button className="primary-action" disabled={busy}>{busy?'Saving…':'Save Customer'}</button></div>
      </form>
    </section>
    <section className="notice-card customer-list-card"><div className="list-heading"><div><h2>Customer Register</h2><p className="muted">{items.length} record(s) shown</p></div><div className="search-wrap"><input value={query} placeholder="Search name, code, phone…" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')load(query).catch(x=>setError(x.message));}}/><button type="button" onClick={()=>load(query).catch(x=>setError(x.message))}>Search</button></div></div>
      {error&&<p className="error-text customer-error">{error}</p>}
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Code</th><th>Customer</th><th>Owner</th><th>Contact</th><th>Area / Location</th><th>Opening (PKR)</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {items.map(c=><tr key={c.id}><td>{c.customer_code}</td><td><b>{c.customer_name}</b></td><td>{c.owner_name||'—'}</td><td>{c.mobile_number||'—'}</td><td>{[c.area,c.address].filter(Boolean).join(' / ')||'—'}</td><td>{Number(c.opening_balance).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2})}</td><td><span className={c.is_active?'status-active':'status-inactive'}>{c.is_active?'Active':'Inactive'}</span></td><td><button className="text-action" onClick={()=>toggle(c)}>{c.is_active?'Deactivate':'Activate'}</button></td></tr>)}
        {!items.length&&<tr><td colSpan={8} className="empty-cell">No customers found.</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
}
