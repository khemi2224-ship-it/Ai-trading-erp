'use client';
import { useCallback, useEffect, useState } from 'react';
type Row={code:string;name:string;account_type:'REVENUE'|'EXPENSE';debit:number|string;credit:number|string;net_amount:number|string};
type Data={from:string;to:string;income:number;expenses:number;netProfit:number;rows:Row[]};
const money=(n:number)=>n.toLocaleString('en-PK',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Date().toLocaleDateString('en-CA');
const monthStart=()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1).toLocaleDateString('en-CA');};
export default function ProfitLossManager(){
 const [from,setFrom]=useState(monthStart()),[to,setTo]=useState(today()),[data,setData]=useState<Data|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{setBusy(true);setError('');try{const r=await fetch(`/api/reports/profit-loss?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,{cache:'no-store'});const d=await r.json();if(!r.ok)throw Error(d.error||'Could not load Profit & Loss.');setData(d);}catch(e){setData(null);setError(e instanceof Error?e.message:'Profit & Loss report failed.');}finally{setBusy(false);}},[from,to]);
 useEffect(()=>{load();},[load]);
 const incomeRows=data?.rows.filter(r=>r.account_type==='REVENUE')||[];const expenseRows=data?.rows.filter(r=>r.account_type==='EXPENSE')||[];
 return <div className="customer-workspace"><section className="notice-card customer-list-card"><div className="list-heading"><div><h2>Profit &amp; Loss</h2><p className="muted">Income and expenses from posted accounting entries for the selected period.</p></div><div className="form-grid"><label>From Date<input type="date" value={from} max={to} onChange={e=>setFrom(e.target.value)}/></label><label>To Date<input type="date" value={to} min={from} onChange={e=>setTo(e.target.value)}/></label></div></div>
 {error&&<p className="error-text customer-error">{error}</p>}{busy&&<p className="muted">Loading Profit &amp; Loss…</p>}
 {data&&<><div className="search-wrap"><strong>Total Income: PKR {money(data.income)}</strong><strong>Total Expenses: PKR {money(data.expenses)}</strong><strong>{data.netProfit>=0?'Net Profit':'Net Loss'}: PKR {money(Math.abs(data.netProfit))}</strong></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Account Code</th><th>Account Name</th><th>Debit (PKR)</th><th>Credit (PKR)</th><th>Net Amount (PKR)</th></tr></thead><tbody><tr><td colSpan={5}><b>Income</b></td></tr>{incomeRows.map(r=><tr key={`income-${r.code}`}><td>{r.code}</td><td>{r.name}</td><td>{Number(r.debit)?money(Number(r.debit)):'—'}</td><td>{Number(r.credit)?money(Number(r.credit)):'—'}</td><td>{money(Number(r.net_amount))}</td></tr>)}{!incomeRows.length&&<tr><td colSpan={5}>No income entries in this period.</td></tr>}<tr><td colSpan={5}><b>Expenses</b></td></tr>{expenseRows.map(r=><tr key={`expense-${r.code}`}><td>{r.code}</td><td>{r.name}</td><td>{Number(r.debit)?money(Number(r.debit)):'—'}</td><td>{Number(r.credit)?money(Number(r.credit)):'—'}</td><td>{money(Number(r.net_amount))}</td></tr>)}{!expenseRows.length&&<tr><td colSpan={5}>No expense entries in this period.</td></tr>}</tbody></table></div><p className="muted">Period: {data.from} to {data.to}. Only POSTED journal entries are included.</p></>}
 </section></div>;
}
