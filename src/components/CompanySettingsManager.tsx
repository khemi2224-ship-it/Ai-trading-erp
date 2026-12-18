'use client';
import { useEffect, useState } from 'react';
type Settings = { software_name:string; company_name:string; address:string|null; phone:string|null; email:string|null; currency_code:string; default_language:'en'|'ur' };
export default function CompanySettingsManager() {
 const [data,setData]=useState<Settings>({software_name:'AI TRADING',company_name:'AI Trading Company',address:'',phone:'',email:'',currency_code:'PKR',default_language:'en'});
 const [loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 useEffect(()=>{fetch('/api/settings/company').then(async r=>{const j=await r.json();if(!r.ok)throw new Error(j.error||'Could not load settings.');if(j.settings)setData(j.settings);}).catch(e=>setError(e.message)).finally(()=>setLoading(false));},[]);
 function change(k:keyof Settings,v:string){setData(d=>({...d,[k]:v}));}
 async function save(e:React.FormEvent){e.preventDefault();setSaving(true);setError('');setMessage('');try{const r=await fetch('/api/settings/company',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({softwareName:data.software_name,companyName:data.company_name,address:data.address,phone:data.phone,email:data.email,currencyCode:data.currency_code,defaultLanguage:data.default_language})});const j=await r.json();if(!r.ok)throw new Error(j.error||'Save failed.');setData(j.settings);setMessage('Company settings saved successfully.');}catch(e){setError(e instanceof Error?e.message:'Save failed.');}finally{setSaving(false);}}
 if(loading)return <div className="notice-card">Loading company settings…</div>;
 return <div className="customer-workspace"><section className="notice-card customer-form-card"><h2>Company & Software Details</h2><p className="muted">Update the names and contact details used by the ERP. Existing transactions will not be changed.</p>{error&&<p className="error-text">{error}</p>}{message&&<p className="status-active">{message}</p>}<form className="customer-form" onSubmit={save}>
 <label>Software Display Name<input maxLength={120} required value={data.software_name} onChange={e=>change('software_name',e.target.value)}/></label>
 <label>Company Name<input maxLength={200} required value={data.company_name} onChange={e=>change('company_name',e.target.value)}/></label>
 <label>Phone Number<input value={data.phone||''} onChange={e=>change('phone',e.target.value)}/></label>
 <label>Email Address<input type="email" value={data.email||''} onChange={e=>change('email',e.target.value)}/></label>
 <label>Currency Code<input maxLength={10} required value={data.currency_code} onChange={e=>change('currency_code',e.target.value)}/></label>
 <label>Default Language<select value={data.default_language} onChange={e=>change('default_language',e.target.value)}><option value="en">English</option><option value="ur">Urdu</option></select></label>
 <label className="wide-field">Company Address<input value={data.address||''} onChange={e=>change('address',e.target.value)}/></label>
 <button className="primary-action" type="submit" disabled={saving}>{saving?'Saving…':'Save Company Settings'}</button>
 </form></section><section className="notice-card"><h2>Logo & Approved Design</h2><p>Existing logo artwork and approved screen designs are preserved. Logo file replacement is not enabled in this settings screen, so no approved logo or layout can be accidentally overwritten.</p></section></div>;
}
