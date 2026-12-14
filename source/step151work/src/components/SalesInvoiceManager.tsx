'use client';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';

type Option = { id: string; [key: string]: any };
type Product = Option & { product_code: string; product_name: string; unit_id: number; unit_name: string; sale_rate: string; avg_cost_rate: string };
type InvoiceItem = { productId: string; quantity: string; rate: string };
type Data = { customers: Option[]; products: Product[]; warehouses: Option[]; orderBookers: Option[]; salesmen: Option[]; vehicles: Option[]; accounts: Option[]; invoices: any[] };
const emptyData: Data = { customers: [], products: [], warehouses: [], orderBookers: [], salesmen: [], vehicles: [], accounts: [], invoices: [] };
const today = new Date().toLocaleDateString('en-CA');

export default function SalesInvoiceManager() {
  const [data, setData] = useState<Data>(emptyData);
  const [date, setDate] = useState(today);
  const [customerId, setCustomerId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [orderBookerId, setOrderBookerId] = useState('');
  const [salesmanId, setSalesmanId] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [paid, setPaid] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [remarks, setRemarks] = useState('');
  const [items, setItems] = useState<InvoiceItem[]>([{ productId: '', quantity: '1', rate: '0' }]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const response = await fetch('/api/sales', { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Could not load sales data.');
    setData(result);
  }, []);
  useEffect(() => { load().catch(e => setError(e.message)); }, [load]);
  const gross = useMemo(() => items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.rate) || 0), 0), [items]);
  const net = Math.max(0, gross - (Number(discount) || 0));
  const due = Math.max(0, net - (Number(paid) || 0));
  function changeItem(index: number, patch: Partial<InvoiceItem>) { setItems(current => current.map((item, i) => i === index ? { ...item, ...patch } : item)); }
  function selectProduct(index: number, productId: string) {
    const product = data.products.find(p => p.id === productId);
    changeItem(index, { productId, rate: product ? String(product.sale_rate) : '0' });
  }
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const response = await fetch('/api/sales', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invoiceDate: date, customerId, warehouseId, orderBookerId, salesmanId, vehicleId, cashBankAccountId: accountId || null, paidAmount: Number(paid), discount: Number(discount), remarks, items: items.map(i => ({ ...i, quantity: Number(i.quantity), rate: Number(i.rate) })) }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Invoice could not be saved.');
      setNotice(`Invoice ${result.invoice.invoiceNumber} saved. Net: PKR ${Number(result.invoice.netAmount).toLocaleString('en-PK')} | Received: PKR ${Number(result.invoice.paidAmount).toLocaleString('en-PK')} | Due: PKR ${Number(result.invoice.dueAmount).toLocaleString('en-PK')}`);
      setItems([{ productId: '', quantity: '1', rate: '0' }]); setDiscount('0'); setPaid('0'); setRemarks('');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : 'Invoice save failed.'); }
    finally { setBusy(false); }
  }
  const opt = (list: Option[], label: (v: Option) => string) => list.map(v => <option key={v.id} value={v.id}>{label(v)}</option>);
  return <div className="customer-workspace">
    <section className="notice-card customer-form-card"><h2>New Sales Invoice</h2><p className="muted">Invoice posting saves the customer balance, accounting journal and warehouse stock movement together. Order Booker, Salesman and Vehicle are required.</p>
      <form className="customer-form" onSubmit={save}>
        <label>Invoice Date *<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label>
        <label>Customer *<select required value={customerId} onChange={e => setCustomerId(e.target.value)}><option value="">Select customer</option>{opt(data.customers,v=>`${v.customer_code} — ${v.customer_name}`)}</select></label>
        <label>Warehouse *<select required value={warehouseId} onChange={e => setWarehouseId(e.target.value)}><option value="">Select warehouse</option>{opt(data.warehouses,v=>`${v.code} — ${v.name}`)}</select></label>
        <label>Order Booker *<select required value={orderBookerId} onChange={e => setOrderBookerId(e.target.value)}><option value="">Select Order Booker</option>{opt(data.orderBookers,v=>`${v.code} — ${v.full_name}`)}</select></label>
        <label>Salesman *<select required value={salesmanId} onChange={e => setSalesmanId(e.target.value)}><option value="">Select Salesman</option>{opt(data.salesmen,v=>`${v.code} — ${v.full_name}`)}</select></label>
        <label>Vehicle *<select required value={vehicleId} onChange={e => setVehicleId(e.target.value)}><option value="">Select Vehicle</option>{opt(data.vehicles,v=>`${v.registration_number} — ${v.vehicle_name}`)}</select></label>
        <div className="wide-field"><h3>Invoice Items</h3><div className="table-scroll"><table className="data-table"><thead><tr><th>Product</th><th>Qty</th><th>Rate (PKR)</th><th>Amount</th><th></th></tr></thead><tbody>{items.map((item,index)=><tr key={index}><td><select required value={item.productId} onChange={e=>selectProduct(index,e.target.value)}><option value="">Select product</option>{opt(data.products,v=>`${v.product_code} — ${v.product_name} (${v.unit_name})`)}</select></td><td><input type="number" min="0.0001" step="0.0001" required value={item.quantity} onChange={e=>changeItem(index,{quantity:e.target.value})}/></td><td><input type="number" min="0" step="0.01" required value={item.rate} onChange={e=>changeItem(index,{rate:e.target.value})}/></td><td>{(Math.max(0,Number(item.quantity)||0)*Math.max(0,Number(item.rate)||0)).toLocaleString('en-PK',{maximumFractionDigits:2})}</td><td><button type="button" className="text-action" disabled={items.length===1} onClick={()=>setItems(items.filter((_,i)=>i!==index))}>Remove</button></td></tr>)}</tbody></table></div><button type="button" className="secondary-action" onClick={()=>setItems([...items,{productId:'',quantity:'1',rate:'0'}])}>+ Add Item</button></div>
        <label>Manual Discount (PKR)<input type="number" min="0" step="0.01" value={discount} onChange={e=>setDiscount(e.target.value)}/></label>
        <label>Amount Received (PKR)<input type="number" min="0" step="0.01" value={paid} onChange={e=>setPaid(e.target.value)}/></label>
        {Number(paid)>0 && <label>Cash / Bank Account *<select required value={accountId} onChange={e=>setAccountId(e.target.value)}><option value="">Select receiving account</option>{opt(data.accounts,v=>`${v.account_name} (${v.account_type})`)}</select></label>}
        <label className="wide-field">Remarks<input value={remarks} onChange={e=>setRemarks(e.target.value)} /></label>
        <div className="wide-field notice-card"><div className="list-heading"><span>Gross Amount</span><b>PKR {gross.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><div className="list-heading"><span>Net Amount</span><b>PKR {net.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div><div className="list-heading"><span>Remaining Customer Due</span><b>PKR {due.toLocaleString('en-PK',{maximumFractionDigits:2})}</b></div></div>
        <div className="wide-field"><button className="primary-action" disabled={busy}>{busy?'Posting Invoice…':'Save & Post Invoice'}</button></div>
      </form>
      {error && <p className="error-text customer-error">{error}</p>}{notice && <p className="status-active">{notice}</p>}
    </section>
    <section className="notice-card customer-list-card"><div className="list-heading"><div><h2>Recent Sales Invoices</h2><p className="muted">Latest 100 posted invoices</p></div></div><div className="table-scroll"><table className="data-table"><thead><tr><th>Invoice</th><th>Date</th><th>Customer</th><th>Order Booker</th><th>Salesman</th><th>Vehicle</th><th>Net (PKR)</th><th>Received</th><th>Due</th></tr></thead><tbody>{data.invoices.map(inv=><tr key={inv.id}><td><b>{inv.invoice_number}</b></td><td>{String(inv.invoice_date).slice(0,10)}</td><td>{inv.customer_name}</td><td>{inv.order_booker||'—'}</td><td>{inv.salesman||'—'}</td><td>{inv.vehicle||'—'}</td><td>{Number(inv.net_amount).toLocaleString('en-PK')}</td><td>{Number(inv.paid_amount).toLocaleString('en-PK')}</td><td>{Number(inv.due_amount).toLocaleString('en-PK')}</td></tr>)}{!data.invoices.length&&<tr><td colSpan={9} className="empty-cell">No sales invoices posted yet.</td></tr>}</tbody></table></div></section>
  </div>;
}
