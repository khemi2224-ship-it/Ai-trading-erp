'use client';
import { useCallback, useEffect, useState } from 'react';
type Row={id:string;[key:string]:any};
type Data={accounts:Row[];rows:Row[];openingBalance:number;totalDebit:number;totalCredit:number;closingBalance:number};
const money=(v:number)=>Number(v||0).toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2});
const typeName:Record<string,string>={CASH_RECEIPT:'Cash Receipt',CASH_PAYMENT:'Cash Payment',BANK_RECEIPT:'Bank Receipt',BANK_PAYMENT:'Bank Payment',BANK_TRANSFER_IN:'Bank Transfer In',BANK_TRANSFER_OUT:'Bank Transfer Out'};
export default function CashBookManager(){
 const today=new Date().toLocaleDateString('en-CA');
 const [from,setFrom]=useState(today),[to,setTo]=useState(today),[accountId,setAccountId]=useState('');
 const [data,setData]=useState<Data>({accounts:[],rows:[],openingBalance:0,totalDebit:0,totalCredit:0,closingBalance:0});
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);setError('');try{const q=new URLSearchParams();if(from)q.set('from',from);if(to)q.set('to',to);if(accountId)q.set('accountId',accountId);const r=await fetch(`/api/cash-book?${q.toString()}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load Cash Book.');setData(d);}catch(e){setError(e instanceof Error?e.message:'Could not load Cash Book.');}finally{setBusy(false);}},[from,to,accountId]);
 useEffect(()=>{load();},[load]);
 return <div className="customer-workspace"><section className="notice-card customer-list-card"><div className="list-heading"><div><h2>Cash Book</h2><p className="muted">Date-wise cash and bank movements from posted Cash/Bank transactions.</p></div><button className="secondary-action" onClick={()=>load()} disabled={busy}>{busy?'Loading…':'Refresh'}</button></div>
 <div className="search-wrap"><label>From Date<input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To Date<input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label><label>Account<select value={accountId} onChange={e=>setAccountId(e.target.value)}><option value="">All Cash & Bank Accounts</option>{data.accounts.map(a=><option key={a.id} value={a.id}>{a.account_name} ({a.account_type})</option>)}</select></label></div>
 {error&&<p className="error-text customer-error">{error}</p>}
 <div className="summary-grid"><div className="summary-card"><span>Opening Balance</span><strong>PKR {money(data.openingBalance)}</strong></div><div className="summary-card"><span>Total Receipts / Inflow</span><strong>PKR {money(data.totalDebit)}</strong></div><div className="summary-card"><span>Total Payments / Outflow</span><strong>PKR {money(data.totalCredit)}</strong></div><div className="summary-card"><span>Closing Balance</span><strong>PKR {money(data.closingBalance)}</strong></div></div>
 <div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Account</th><th>Type</th><th>Reference</th><th>Description</th><th>Receipt / Inflow</th><th>Payment / Outflow</th><th>Running Balance</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.id}><td>{String(r.tx_date).slice(0,10)}</td><td>{r.account_name}</td><td>{typeName[r.tx_type]||r.tx_type}</td><td>{r.reference_number||'—'}</td><td>{r.description||'—'}</td><td>{r.debit?money(r.debit):'—'}</td><td>{r.credit?money(r.credit):'—'}</td><td><b>{money(r.running_balance)}</b></td></tr>)}{!data.rows.length&&<tr><td colSpan={8} className="empty-cell">No Cash/Bank transactions found for this period.</td></tr>}</tbody></table></div>
 <p className="muted">Note: Running balance is calculated from opening balances and Cash/Bank transactions. Transfers are shown as an outflow from one account and an inflow to the other.</p></section></div>;
}
