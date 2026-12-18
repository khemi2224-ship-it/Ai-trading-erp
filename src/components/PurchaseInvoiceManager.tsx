'use client';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

type Option = { id: string; [key: string]: any };
type Product = Option & { product_code: string; product_name: string; unit_name: string; purchase_rate: string };
type Item = { productId: string; quantity: string; rate: string };
type Data = { vendors: Option[]; products: Product[]; warehouses: Option[]; accounts: Option[]; invoices: any[] };
const empty: Data = { vendors: [], products: [], warehouses: [], accounts: [], invoices: [] };
const today = new Date().toLocaleDateString('en-CA');

export default function PurchaseInvoiceManager() {
  const [data,setData]=useState<Data>(empty); const [date,setDate]=useState(today); const [vendorId,setVendorId]=useState(''); const [warehouseId,setWarehouseId]=useState('');
  const [accountId,setAccountId]=useState(''); const [paid,setPaid]=useState('0'); const [discount,setDiscount]=useState('0'); const [remarks,setRemarks]=useState('');
  const [items,setItems]=useState<Item[]>([{productId:'',quantity:'1',rate:'0'}]); const [error,setError]=useState(''); const [notice,setNotice]=useState(''); const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{const r=await fetch('/api/purchases',{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'Could not load purchase data.');setData(d);},[]);
  useEffect(()=>{load().catch(e=>setError(e.message));},[load]);
  const gross=useMemo(()=>items.reduce((s,i)=>s+Math.max(0,Number(i.quantity)||0)*Math.max(0,Number(i.rate)||0),0),[items]);
  const net=Math.max(0,gross-(Number(discount)||0)); const due=Math.max(0,net-(Number(paid)||0));
  function patch(index:number,p:Partial<Item>){setItems(a=>a.map((v,i)=>i===index?{...v,...p}:v));}
  function choose(index:number,id:string){const p=data.products.find(x=>x.id===id);patch(index,{productId:id,rate:p?String(p.purchase_rate):'0'});}
  async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');setNotice('');try{const r=await fetch('/api/purchases',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purchaseDate:date,vendorId,warehouseId,cashBankAccountId:accountId||null,paidAmount:Number(paid),discount:Number(discount),remarks,items:items.map(i=>({...i,quantity:Number(i.quantity),rate:Number(i.rate)}))})});const d=await r.json();if(!r.ok)throw new Error(d.error||'Purchase could not be saved.');setNotice(`Purchase ${d.purchase.purchaseNumber} posted. Net PKR ${Number(d.purchase.netAmount).toLocaleString('en-PK')} | Paid PKR ${Number(d.purchase.paidAmount).toLocaleString('en-PK')} | Supplier due PKR ${Number(d.purchase.dueAmount).toLocaleString('en-PK')}`);setItems([{productId:'',quantity:'1',rate:'0'}]);setDiscount('0');setPaid('0');setRemarks('');await load();}catch(x){setError(x instanceof Error?x.message:'Purchase save failed.');}finally{setBusy(false);}}
  const options=(arr:Option[],label:(v:Option)=>string)=>arr.map(v=><option key={v.id} value={v.id}>{label(v)}</option>);
  return <div className="customer-workspace">
    <section className="notice-card customer-form-card"><h2>New Purchase Invoice</h2><p className="muted">Posting updates supplier payable, cash/bank, accounting journal, product average cost and warehouse stock together.</p>
      <form className="customer-form" onSubmit={save}>
        <label>Purchase Date *<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
        <label>Supplier *<select required value={vendorId} onChange={e=>setVendorId(e.target.value)}><option value="">Select supplier</option>{options(data.vendors,v=>`${v.vendor_code} — ${v.vendor_name}`)}</select></label>
        <label>Warehouse *<select required value={warehouseId} onChange={e=>setWarehouseId(e.target.value)}><option value="">Select warehouse</option>{options(data.warehouses,v=>`${v.code} — ${v.name}`)}</select></label>
        <div className="wide-field"><h3>Purchase Items</h3><div className="table-scroll"><table className="data-table"><thead><tr><th>Product</th><th>Qty</th><th>Purchase Rate (PKR)</th><th>Amount</th><th></th></tr></thead><tbody>{items.map((it,i)=><tr key={i}><td><select required value={it.productId} onChange={e=>choose(i,e.target.value)}><option value="">Select product</option>{options(data.products,p=>`${p.product_code} — ${p.product_name} (${p.unit_name})`)}</select></td><td><input type="number" min="0.0001" step="0.0001" required value={it.quantity} onChange={e=>patch(i,{quantity:e.target.value})}/></td><td><input type="number" min="0" step="0.01" required value={it.rate} onChange={e=>patch(i,{rate:e.target.value})}/></td><td>{(Math.max(0,Number(it.quantity)||0)*Math.max(0,Number(it.rate)||0)).toLocaleString('en-PK',{maximumFractionDigits:2})}</td><td><button type="button" className="text-action" disabled={items.length===1} onClick={()=>setItems(items.filter((_,n)=>n!==i))}>Remove</button></td></tr>)}</tbody></table></div><button type="button" className="secondary-action" onClick={()=>setItems([...items,{productId:'',quantity:'1',rate:'0'}])}>+ Add Item</button></div>
        <label>Manual Discount (PKR)<input type="number" min="0" step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>
        <label>Amount Paid (PKR)<input type="number" min="0" step="0.01" value={paid} onChange={e=>setPaid(e.target.value)}/></label>
        {Number(paid)>0&&<label>Cash / Bank Account *<select required value={accountId} onChange={e=>setAccountId(e.target.value)}><option value="">Select payment account</option>{options(data.accounts,v=>`${v.account_name} (${v.account_type})`)}</select></label>}
        <label className="wide-field">Remarks<input value={remarks} onChange={e=>setRemarks(e.target.value)}/></label>
        <div className="wide-field notice-card"><div className="list-heading"><span>Gross Amount</span><b>PKR {gross.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><div className="list-heading"><span>Net Purchase</span><b>PKR {net.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><div className="list-heading"><span>Remaining Supplier Due</span><b>PKR {due.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div></div>
        <div className="wide-field"><button className="primary-action" disabled={busy}>{busy?'Posting Purchase…':'Save & Post Purchase'}</button></div>
      </form>{error&&<p className="error-text customer-error">{error}</p>}{notice&&<p className="status-active">{notice}</p>}
    </section>
    <section className="notice-card customer-list-card"><div className="list-heading"><div><h2>Recent Purchase Invoices</h2><p className="muted">Latest 100 posted purchases</p></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Purchase</th><th>Date</th><th>Supplier</th><th>Warehouse</th><th>Net (PKR)</th><th>Paid</th><th>Due</th></tr></thead><tbody>{data.invoices.map(i=><tr key={i.id}><td><b>{i.purchase_number}</b></td><td>{String(i.purchase_date).slice(0,10)}</td><td>{i.vendor_name}</td><td>{i.warehouse_name||'—'}</td><td>{Number(i.net_amount).toLocaleString('en-PK')}</td><td>{Number(i.paid_amount).toLocaleString('en-PK')}</td><td>{Number(i.due_amount).toLocaleString('en-PK')}</td></tr>)}{!data.invoices.length&&<tr><td colSpan={7} className="empty-cell">No purchase invoices posted yet.</td></tr>}</tbody></table></div></section>
  </div>;
}
