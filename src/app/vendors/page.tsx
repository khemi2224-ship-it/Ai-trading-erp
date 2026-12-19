"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeft, Plus, Search, Users, X } from "lucide-react";

type Vendor = {
  id: string;
  vendor_code: string;
  vendor_name: string;
  mobile_number: string | null;
  address: string | null;
  opening_balance: number | string;
  advance_balance: number | string;
  is_active: boolean;
};
type Draft = { vendorCode: string; vendorName: string; mobileNumber: string; address: string; openingBalance: string; advanceBalance: string };
const blankDraft: Draft = { vendorCode: "", vendorName: "", mobileNumber: "", address: "", openingBalance: "0", advanceBalance: "0" };
const money = (n: number | string) => new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(Number(n) || 0);

export default function VendorsPage() {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState<Draft>(blankDraft);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadVendors = useCallback(async (q: string) => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/vendors?q=${encodeURIComponent(q)}`, { cache: "no-store" });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || (response.status === 401 ? "Session expired. Please sign in again." : "Could not load vendors."));
      setVendors(Array.isArray(payload.vendors) ? payload.vendors : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vendor service unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadVendors(query); }, [query, loadVendors]);

  const totalOpening = useMemo(() => vendors.reduce((sum, c) => sum + (Number(c.opening_balance) || 0), 0), [vendors]);

  async function addVendor(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          openingBalance: Number(draft.openingBalance) || 0,
          advanceBalance: Number(draft.advanceBalance) || 0,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Vendor could not be saved.");
      setDraft(blankDraft);
      setShowForm(false);
      await loadVendors(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vendor service unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(vendor: Vendor) {
    setError("");
    try {
      const response = await fetch(`/api/vendors/${vendor.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !vendor.is_active }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || "Vendor status could not be updated.");
      await loadVendors(query);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Vendor service unavailable.");
    }
  }

  return <main style={{ minHeight: "100vh", background: "#f3f6fb", color: "#172b4d", padding: 24 }}>
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
        <div>
          <a href="/" style={{ color: "#2563eb", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 10 }}><ArrowLeft size={16}/> Dashboard</a>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 750 }}>Vendors Master</h1>
          <p style={{ margin: "6px 0 0", color: "#64748b" }}>Secure vendor directory · PostgreSQL</p>\n          <div aria-label="Pakistan theme" style={{ marginTop: 12, display: "inline-flex", alignItems: "center", gap: 9, border: "1px solid #bbf7d0", background: "#f0fdf4", color: "#166534", borderRadius: 8, padding: "7px 11px", fontSize: 12, fontWeight: 700 }}><span style={{ background: "#166534", color: "#fff", padding: "2px 6px", borderRadius: 4 }}>☾ ★</span><span>پاکستان کے کاروبار کے لیے</span><span style={{ color: "#94a3b8" }}>·</span><span>Pakistan Business Theme</span></div>
        </div>
        <button onClick={() => setShowForm(true)} style={{ background: "#1d4ed8", color: "white", border: 0, borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 8, fontWeight: 700, cursor: "pointer" }}><Plus size={18}/> Add Vendor</button>
      </header>

      {error && <div role="alert" style={{ background: "#fee2e2", color: "#991b1b", borderRadius: 10, padding: 12, marginBottom: 16 }}>{error}</div>}

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><Users color="#2563eb"/><div style={{ color: "#64748b", marginTop: 8, fontSize: 13 }}>Vendors returned</div><b style={{ fontSize: 24 }}>{vendors.length}</b></div>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><div style={{ color: "#64748b", fontSize: 13 }}>Vendor opening balance total (Rs.)</div><b style={{ fontSize: 24 }}>{money(totalOpening)}</b></div>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><div style={{ color: "#64748b", fontSize: 13 }}>Active in current results</div><b style={{ fontSize: 24 }}>{vendors.filter(c => c.is_active).length}</b></div>
      </div>

      <div style={{display:"flex",gap:8,flexWrap:"wrap",margin:"0 0 12px"}}><button onClick={()=>window.print()} style={{background:"#334155",color:"white",border:0,borderRadius:8,padding:"9px 13px"}}>Print / Save PDF</button><button onClick={()=>{const headers=["Code","Vendor name","Mobile","Address","Opening balance (Rs.)","Advance balance (Rs.)","Status"];const data=vendors.map(v=>[v.vendor_code,v.vendor_name,v.mobile_number||"",v.address||"",money(v.opening_balance),money(v.advance_balance),v.is_active?"Active":"Inactive"]);const csv=[headers,...data].map(row=>row.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\\r\\n");const blob=new Blob(["\\uFEFF"+csv],{type:"text/csv;charset=utf-8;"});const url=URL.createObjectURL(blob);const link=document.createElement("a");link.href=url;link.download="vendors-master.csv";link.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000)}} style={{background:"#15803d",color:"white",border:0,borderRadius:8,padding:"9px 13px"}}>Export Excel-compatible CSV</button></div><section style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", borderBottom: "1px solid #e2e8f0" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Vendor list</h2>
          <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid #cbd5e1", borderRadius: 9, padding: "8px 10px", minWidth: 230 }}><Search size={17} color="#64748b"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search code, name, mobile…" style={{ border: 0, outline: 0, width: "100%", fontSize: 14 }}/></div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 850 }}>
            <thead><tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b", fontSize: 12 }}>
              {["Code", "Vendor name", "Mobile", "Address", "Opening balance (Rs.)", "Advance balance (Rs.)", "Status", "Action"].map(h => <th key={h} style={{ padding: "13px 14px", fontWeight: 700 }}>{h}</th>)}
            </tr></thead>
            <tbody>{vendors.map(c => <tr key={c.id} style={{ borderTop: "1px solid #edf2f7", fontSize: 14 }}>
              <td style={{ padding: 14, color: "#2563eb", fontWeight: 700 }}>{c.vendor_code}</td><td style={{ padding: 14, fontWeight: 650 }}>{c.vendor_name}</td><td style={{ padding: 14 }}>{c.mobile_number || "—"}</td><td style={{ padding: 14 }}>{c.address || "—"}</td><td style={{ padding: 14, textAlign: "right" }}>{money(c.opening_balance)}</td><td style={{ padding: 14, textAlign: "right" }}>{money(c.advance_balance)}</td><td style={{ padding: 14 }}><span style={{ background: c.is_active ? "#dcfce7" : "#fee2e2", color: c.is_active ? "#166534" : "#991b1b", borderRadius: 20, padding: "4px 9px", fontSize: 12, fontWeight: 700 }}>{c.is_active ? "Active" : "Inactive"}</span></td><td style={{ padding: 14 }}><button onClick={() => void toggleActive(c)} style={{ border: "1px solid #cbd5e1", background: "#fff", borderRadius: 7, padding: "6px 9px", cursor: "pointer" }}>{c.is_active ? "Deactivate" : "Activate"}</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        {loading && <p style={{ padding: 20, textAlign: "center", color: "#64748b" }}>Loading vendor records…</p>}
        {!loading && vendors.length === 0 && !error && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No matching vendors found.</p>}
        <div style={{ padding: 14, color: "#64748b", fontSize: 12, borderTop: "1px solid #e2e8f0" }}>Data is retrieved from PostgreSQL through the authenticated API. Access requires an authorized ERP role.</div>
      </section>

      {showForm && <div role="dialog" aria-modal="true" aria-label="Add vendor" style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", display: "grid", placeItems: "center", padding: 16, zIndex: 50 }}>
        <form onSubmit={addVendor} style={{ width: "min(560px, 100%)", background: "white", borderRadius: 16, padding: 22, boxShadow: "0 20px 60px rgba(0,0,0,.2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}><h2 style={{ margin: 0, fontSize: 20 }}>Add vendor</h2><button type="button" onClick={() => setShowForm(false)} aria-label="Close" style={{ border: 0, background: "transparent", cursor: "pointer" }}><X/></button></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
            {([["vendorCode","Vendor code *"],["vendorName","Vendor name *"],["mobileNumber","Mobile number"],["address","Address"],["openingBalance","Opening balance (Rs.)"],["advanceBalance","Advance balance (Rs.)"]] as const).map(([key,label]) => <label key={key} style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 650 }}>{label}<input required={key === "vendorCode" || key === "vendorName"} type={key === "openingBalance" || key === "advanceBalance" ? "number" : "text"} min={key === "advanceBalance" ? "0" : undefined} step={key === "openingBalance" || key === "advanceBalance" ? "0.01" : undefined} value={draft[key]} onChange={e => setDraft(prev => ({ ...prev, [key]: e.target.value }))} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: 10, fontSize: 14 }}/></label>)}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}><button type="button" onClick={() => setShowForm(false)} style={{ border: "1px solid #cbd5e1", background: "white", borderRadius: 9, padding: "10px 14px", cursor: "pointer" }}>Cancel</button><button type="submit" disabled={busy} style={{ border: 0, background: "#1d4ed8", color: "white", borderRadius: 9, padding: "10px 14px", fontWeight: 700, cursor: busy ? "wait" : "pointer" }}>{busy ? "Saving…" : "Save vendor"}</button></div>
        </form>
      </div>}
    </div>
  </main>;
}
