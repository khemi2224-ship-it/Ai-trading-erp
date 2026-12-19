"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, Plus, Search, Users, X } from "lucide-react";

type Customer = {
  id: string;
  customer_code: string;
  customer_name: string;
  mobile_number: string | null;
  address: string | null;
  opening_balance: number | string;
  credit_limit: number | string;
  is_active: boolean;
};
type Draft = { customerCode: string; customerName: string; mobileNumber: string; address: string; openingBalance: string; creditLimit: string };
const blankDraft: Draft = { customerCode: "", customerName: "", mobileNumber: "", address: "", openingBalance: "0", creditLimit: "0" };
const money = (n: number | string) => new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(Number(n) || 0);

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadCustomers = useCallback(async (q: string) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/customers?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || (response.status === 401 ? "Session expired. Please sign in again." : "Could not load customers."));
      setCustomers(Array.isArray(payload.customers) ? payload.customers : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Customer service unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadCustomers(query); }, [query, loadCustomers]);

  const totalOpening = useMemo(() => customers.reduce((sum, c) => sum + (Number(c.opening_balance) || 0), 0), [customers]);

  async function addCustomer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          openingBalance: Number(draft.openingBalance) || 0,
          creditLimit: Number(draft.creditLimit) || 0,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Customer could not be saved.");
      setDraft(blankDraft);
      setShowForm(false);
      await loadCustomers(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Customer service unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(customer: Customer) {
    setError("");
    try {
      const response = await fetch(`/api/customers/${customer.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !customer.is_active }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Customer status could not be updated.");
      await loadCustomers(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Customer service unavailable.");
    }
  }

  return <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#172b4d", padding: 24 }}>
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
        <div>
          <a href="/" style={{ color: "#2563eb", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 10 }}><ArrowLeft size={16}/> Dashboard</a>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 750 }}>Customers Master</h1>
          <p style={{ margin: "6px 0 0", color: "#64748b" }}>Secure customer directory · PostgreSQL</p>\n          <div aria-label="Pakistan theme" style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 9, border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", borderRadius: 8, padding: "7px 11px", fontSize: 12, fontWeight: 700 }}><span style={{ background: "#166534", color: "#fff", padding: "2px 6px", borderRadius: 4 }}>☾ ★</span><span>پاکستان کے کاروبار کے لیے</span><span style={{ color: "#94a3b8" }}>·</span><span>Pakistan Business Theme</span></div>
        </div>
        <button onClick={() => setShowForm(true)} style={{ background: "#1d4ed8", color: "white", border: 0, borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 8, fontWeight: 700, cursor: "pointer" }}><Plus size={18}/> Add Customer</button>
      </header>

      {error && <div role="alert" style={{ background: "#fee2e2", color: "#991b1b", borderRadius: 10, padding: 12, marginBottom: 16 }}>{error}</div>}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><Users color="#2563eb"/><div style={{ color: "#64748b", marginTop: 8, fontSize: 13 }}>Customers returned</div><b style={{ fontSize: 24 }}>{customers.length}</b></div>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><div style={{ color: "#64748b", fontSize: 13 }}>Opening balance total (Rs.)</div><b style={{ fontSize: 24 }}>{money(totalOpening)}</b></div>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><div style={{ color: "#64748b", fontSize: 13 }}>Active in current results</div><b style={{ fontSize: 24 }}>{customers.filter(c => c.is_active).length}</b></div>
      </div>

      <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"0 0 12px"}}><button onClick={()=>window.print()} style={{background:"#334155",color:"white",border:0,borderRadius:8,padding:"9px 13px"}}>Print / Save PDF</button><button onClick={()=>{const headers=["Code","Customer name","Mobile","Address","Opening balance (Rs.)","Credit limit (Rs.)","Status"];const data=customers.map(v=>[v.customer_code,v.customer_name,v.mobile_number||"",v.address||"",money(v.opening_balance),money(v.credit_limit),v.is_active?"Active":"Inactive"]);const csv=[headers,...data].map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\\r\\n");const blob=new Blob(["\\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="customers-master.csv";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}} style={{background:"#15803d",color:"white",border:0,borderRadius:8,padding:"9px 13px"}}>Export Excel-compatible CSV</button></div><section style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", borderBottom: "1px solid #e2e8f0" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Customer list</h2>
          <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid #cbd5e1", borderRadius: 9, padding: "8px 10px", minWidth: 230 }}><Search size={17} color="#64748b"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search code, name, mobile…" style={{ border: 0, outline: 0, width: "100%", fontSize: 14 }}/></div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 850 }}>
            <thead><tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b", fontSize: 12 }}>
              {["Code", "Customer name", "Mobile", "Address", "Opening balance (Rs.)", "Credit limit (Rs.)", "Status", "Action"].map(h => <th key={h} style={{ padding: "13px 14px", fontWeight: 700 }}>{h}</th>)}
            </tr></thead>
            <tbody>{customers.map(c => <tr key={c.id} style={{ borderTop: "1px solid #edf2f7", fontSize: 14 }}>
              <td style={{ padding: 14, color: "#2563eb", fontWeight: 700 }}>{c.customer_code}</td><td style={{ padding: 14, fontWeight: 650 }}>{c.customer_name}</td><td style={{ padding: 14 }}>{c.mobile_number || "—"}</td><td style={{ padding: 14 }}>{c.address || "—"}</td><td style={{ padding: 14, textAlign: "right" }}>{money(c.opening_balance)}</td><td style={{ padding: 14, textAlign: "right" }}>{money(c.credit_limit)}</td><td style={{ padding: 14 }}><span style={{ background: c.is_active ? "#dcfce7" : "#fee2e2", color: c.is_active ? "#166534" : "#991b1b", borderRadius: 20, padding: "4px 9px", fontSize: 12, fontWeight: 700 }}>{c.is_active ? "Active" : "Inactive"}</span></td><td style={{ padding: 14 }}><button onClick={() => void toggleActive(c)} style={{ border: "1px solid #cbd5e1", background: "#fff", borderRadius: 7, padding: "6px 9px", cursor: "pointer" }}>{c.is_active ? "Deactivate" : "Activate"}</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        {loading && <p style={{ padding: 20, textAlign: "center", color: "#64748b" }}>Loading customer records…</p>}
        {!loading && customers.length === 0 && !error && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No matching customers found.</p>}
        <div style={{ padding: 14, color: "#64748b", fontSize: 12, borderTop: "1px solid #e2e8f0" }}>Data is retrieved from PostgreSQL through the authenticated API. Access requires an authorized ERP role.</div>
      </section>

      {showForm && <div role="dialog" aria-modal="true" aria-label="Add customer" style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", display: "grid", placeItems: "center", padding: 16, zIndex: 50 }}>
        <form onSubmit={addCustomer} style={{ width: "min(560px, 100%)", background: "white", borderRadius: 16, padding: 22, boxShadow: "0 20px 60px rgba(0,0,0,.2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}><h2 style={{ margin: 0, fontSize: 20 }}>Add customer</h2><button type="button" onClick={() => setShowForm(false)} aria-label="Close" style={{ border: 0, background: "transparent", cursor: "pointer" }}><X/></button></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
            {([["customerCode","Customer code *"],["customerName","Customer name *"],["mobileNumber","Mobile number"],["address","Address"],["openingBalance","Opening balance (Rs.)"],["creditLimit","Credit limit (Rs.)"]] as const).map(([key,label]) => <label key={key} style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 650 }}>{label}<input required={key === "customerCode" || key === "customerName"} type={key === "openingBalance" || key === "creditLimit" ? "number" : "text"} min={key === "creditLimit" ? "0" : undefined} step={key === "openingBalance" || key === "creditLimit" ? "0.01" : undefined} value={draft[key]} onChange={e => setDraft(prev => ({ ...prev, [key]: e.target.value }))} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: 10, fontSize: 14 }}/></label>)}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}><button type="button" onClick={() => setShowForm(false)} style={{ border: "1px solid #cbd5e1", background: "white", borderRadius: 9, padding: "10px 14px", cursor: "pointer" }}>Cancel</button><button type="submit" disabled={busy} style={{ border: 0, background: "#1d4ed8", color: "white", borderRadius: 9, padding: "10px 14px", fontWeight: 700, cursor: busy ? "wait" : "pointer" }}>{busy ? "Saving…" : "Save customer"}</button></div>
        </form>
      </div>}
    </div>
  </main>;
}
