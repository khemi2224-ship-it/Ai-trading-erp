"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Search, CalendarDays, Truck } from "lucide-react";

type Purchase = { id:string; purchase_number:string; purchase_date:string; purchase_type:string; vendor_code:string; vendor_name:string; gross_amount:number|string; manual_discount:number|string; net_amount:number|string; paid_amount:number|string; credited_amount:number|string; payment_type:string; status:string; remarks:string|null };
const money=(n:number|string)=>new Intl.NumberFormat("en-PK",{maximumFractionDigits:2}).format(Number(n)||0);
export default function PurchasePage(){
 const [rows,setRows]=useState<Purchase[]>([]),[dateOpen,setDateOpen]=useState(""),[dateClosed,setDateClosed]=useState(""),[q,setQ]=useState(""),[loading,setLoading]=useState(false),[error,setError]=useState("");
 async function search(){setLoading(true);setError("");try{const params=new URLSearchParams();if(dateOpen)params.set("dateOpen",dateOpen);if(dateClosed)params.set("dateClosed",dateClosed);if(q)params.set("q",q);const res=await fetch("/api/purchases?"+params.toString(),{cache:"no-store"});const payload=await res.json().catch(()=>({}));if(!res.ok)throw new Error(payload.error||"Purchase search failed");setRows(Array.isArray(payload.purchases)?payload.purchases:[]);}catch(e){setError(e instanceof Error?e.message:"Purchase service unavailable.");}finally{setLoading(false)}}
 useEffect(()=>{void search()},[]);
 return <main style={{minHeight:"100vh",background:"#f3f6fb",color:"#172b4d",padding:24}}><div style={{maxWidth:1250,margin:"0 auto"}}>
 <header style={{marginBottom:20}}><a href="/" style={{color:"#2563eb",textDecoration:"none",display:"inline-flex",gap:6,alignItems:"center"}}><ArrowLeft size={16}/> Dashboard</a><h1 style={{fontSize:28,margin:"10px 0"}}>Purchase Voucher</h1><p style={{color:"#64748b",margin:0}}>Purchase register · Search by vendor, code or voucher number</p></header>
 <section style={{background:"white",border:"1px solid #e2e8f0",borderRadius:12,padding:16,display:"flex",gap:12,alignItems:"end",flexWrap:"wrap",marginBottom:16}}>
 <label style={{display:"grid",gap:6,fontSize:13,fontWeight:650}}>Date Open<input type="date" value={dateOpen} onChange={e=>setDateOpen(e.target.value)} style={{padding:10,border:"1px solid #cbd5e1",borderRadius:8}}/></label>
 <label style={{display:"grid",gap:6,fontSize:13,fontWeight:650}}>Date Closed<input type="date" value={dateClosed} onChange={e=>setDateClosed(e.target.value)} style={{padding:10,border:"1px solid #cbd5e1",borderRadius:8}}/></label>
 <label style={{display:"grid",gap:6,fontSize:13,fontWeight:650,flex:"1 1 240px"}}>Search<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Voucher number / vendor name / code" style={{padding:10,border:"1px solid #cbd5e1",borderRadius:8}}/></label>
 <button onClick={()=>void search()} disabled={loading} style={{background:"#1d4ed8",color:"white",border:0,borderRadius:9,padding:"11px 16px",fontWeight:700,display:"flex",gap:7,alignItems:"center"}}><Search size={17}/>{loading?"Searching…":"Search"}</button>
 </section>
 {error&&<div role="alert" style={{background:"#fee2e2",color:"#991b1b",padding:12,borderRadius:9,marginBottom:12}}>{error}</div>}
 <section style={{background:"white",border:"1px solid #e2e8f0",borderRadius:12,overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:13}}><thead style={{background:"#eff6ff"}}><tr>{["Voucher No.","Date","Vendor Code","Vendor Name","Gross","Discount","Net Amount","Paid","Credit","Payment","Status"].map(h=><th key={h} style={{padding:12,textAlign:"left",whiteSpace:"nowrap"}}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id} style={{borderTop:"1px solid #e2e8f0"}}>{[r.purchase_number,r.purchase_date,r.vendor_code,r.vendor_name,money(r.gross_amount),money(r.manual_discount),money(r.net_amount),money(r.paid_amount),money(r.credited_amount),r.payment_type,r.status].map((v,i)=><td key={i} style={{padding:12,whiteSpace:"nowrap"}}>{v}</td>)}</tr>)}{!loading&&rows.length===0&&<tr><td colSpan={11} style={{padding:24,textAlign:"center",color:"#64748b"}}>No purchase records found for this search.</td></tr>}</tbody></table></section>
 <p style={{color:"#64748b",fontSize:12,marginTop:12}}>This is the purchase register/search view. Purchase voucher creation and stock/account posting require the next implementation phase.</p>
 </div></main>
}
