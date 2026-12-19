"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, Plus, Search, Users, Download, Pencil, X } from "lucide-react";

type Customer = {
  code: string;
  name: string;
  mobile: string;
  address: string;
  openingBalance: number;
  creditLimit: number;
  active: boolean;
};

const demoCustomers: Customer[] = [
  { code: "CUS-001", name: "Al Madina Store", mobile: "0300-1234567", address: "Karachi", openingBalance: 125000, creditLimit: 500000, active: true },
  { code: "CUS-002", name: "New Karachi Traders", mobile: "0321-7654321", address: "North Karachi", openingBalance: 0, creditLimit: 250000, active: true },
  { code: "CUS-003", name: "Hassan General Store", mobile: "0333-1122334", address: "Gulshan-e-Iqbal", openingBalance: 45000, creditLimit: 150000, active: true },
];

const money = (n: number) => new Intl.NumberFormat("en-PK", { maximumFractionDigits: 2 }).format(n);

export default function CustomersPage() {
  const [customers, setCustomers] = useState(demoCustomers);
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState({ code: "", name: "", mobile: "", address: "", openingBalance: "0", creditLimit: "0" });
  const filtered = useMemo(() => customers.filter(c => [c.code, c.name, c.mobile, c.address].join(" ").toLowerCase().includes(query.toLowerCase())), [customers, query]);

  function addCustomer(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.code.trim() || !draft.name.trim()) return;
    if (customers.some(c => c.code.toLowerCase() === draft.code.trim().toLowerCase())) {
      alert("Customer code already exists.");
      return;
    }
    setCustomers(prev => [{ ...draft, code: draft.code.trim(), name: draft.name.trim(), openingBalance: Number(draft.openingBalance) || 0, creditLimit: Number(draft.creditLimit) || 0, active: true }, ...prev]);
    setDraft({ code: "", name: "", mobile: "", address: "", openingBalance: "0", creditLimit: "0" });
    setShowForm(false);
  }

  return <div style={{ minHeight: "100vh", background: "#f3f6fb", color: "#172b4d", padding: "24px", fontFamily: "inherit" }}>
    <div style={{ maxWidth: 1200, margin: "0 auto" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 24 }}>
        <div>
          <a href="/" style={{ color: "#2563eb", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6, marginBottom: 10 }}><ArrowLeft size={16}/> Dashboard</a>
          <h1 style={{ margin: 0, fontSize: 28, fontWeight: 750 }}>Customers Master</h1>
          <p style={{ margin: "6px 0 0", color: "#64748b" }}>Customer directory · Owner Preview / Test Mode (sample data only)</p>
        </div>
        <button onClick={() => setShowForm(true)} style={{ background: "#1d4ed8", color: "white", border: 0, borderRadius: 10, padding: "12px 16px", display: "flex", alignItems: "center", gap: 8, fontWeight: 700, cursor: "pointer" }}><Plus size={18}/> Add Customer</button>
      </div>

      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 18 }}>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><Users color="#2563eb"/><div style={{ color: "#64748b", marginTop: 8, fontSize: 13 }}>Customers shown</div><b style={{ fontSize: 24 }}>{customers.length}</b></div>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><div style={{ color: "#64748b", fontSize: 13 }}>Opening balance total (Rs.)</div><b style={{ fontSize: 24 }}>{money(customers.reduce((s, c) => s + c.openingBalance, 0))}</b></div>
        <div style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 12, padding: 16, flex: "1 1 180px" }}><div style={{ color: "#64748b", fontSize: 13 }}>Active customers</div><b style={{ fontSize: 24 }}>{customers.filter(c => c.active).length}</b></div>
      </div>

      <section style={{ background: "white", border: "1px solid #e2e8f0", borderRadius: 14, overflow: "hidden" }}>
        <div style={{ padding: 16, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", borderBottom: "1px solid #e2e8f0" }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Customer list</h2>
          <div style={{ display: "flex", alignItems: "center", gap: 8, border: "1px solid #cbd5e1", borderRadius: 9, padding: "8px 10px", minWidth: 230 }}><Search size={17} color="#64748b"/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search code, name, mobile…" style={{ border: 0, outline: 0, width: "100%", fontSize: 14 }}/></div>
        </div>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
            <thead><tr style={{ background: "#f8fafc", textAlign: "left", color: "#64748b", fontSize: 12 }}>
              {["Code", "Customer name", "Mobile", "Address", "Opening balance (Rs.)", "Credit limit (Rs.)", "Status"].map(h => <th key={h} style={{ padding: "13px 14px", fontWeight: 700 }}>{h}</th>)}
            </tr></thead>
            <tbody>{filtered.map(c => <tr key={c.code} style={{ borderTop: "1px solid #edf2f7", fontSize: 14 }}>
              <td style={{ padding: 14, color: "#2563eb", fontWeight: 700 }}>{c.code}</td><td style={{ padding: 14, fontWeight: 650 }}>{c.name}</td><td style={{ padding: 14 }}>{c.mobile || "—"}</td><td style={{ padding: 14 }}>{c.address || "—"}</td><td style={{ padding: 14, textAlign: "right" }}>{money(c.openingBalance)}</td><td style={{ padding: 14, textAlign: "right" }}>{money(c.creditLimit)}</td><td style={{ padding: 14 }}><span style={{ background: c.active ? "#dcfce7" : "#fee2e2", color: c.active ? "#166534" : "#991b1b", borderRadius: 20, padding: "4px 9px", fontSize: 12, fontWeight: 700 }}>{c.active ? "Active" : "Inactive"}</span></td>
            </tr>)}</tbody>
          </table>
        </div>
        {filtered.length === 0 && <p style={{ padding: 24, textAlign: "center", color: "#64748b" }}>No matching customers found.</p>}
        <div style={{ padding: 14, color: "#64748b", fontSize: 12, borderTop: "1px solid #e2e8f0" }}>Preview records are held in page memory only. They are not saved to PostgreSQL.</div>
      </section>

      {showForm && <div role="dialog" aria-modal="true" aria-label="Add customer" style={{ position: "fixed", inset: 0, background: "rgba(15,23,42,.45)", display: "grid", placeItems: "center", padding: 16, zIndex: 50 }}>
        <form onSubmit={addCustomer} style={{ width: "min(560px, 100%)", background: "white", borderRadius: 16, padding: 22, boxShadow: "0 20px 60px rgba(0,0,0,.2)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}><h2 style={{ margin: 0, fontSize: 20 }}>Add customer · Preview</h2><button type="button" onClick={() => setShowForm(false)} aria-label="Close" style={{ border: 0, background: "transparent", cursor: "pointer" }}><X/></button></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 14 }}>
            {([["code","Customer code *"],["name","Customer name *"],["mobile","Mobile number"],["address","Address"],["openingBalance","Opening balance (Rs.)"],["creditLimit","Credit limit (Rs.)"]] as const).map(([key,label]) => <label key={key} style={{ display: "grid", gap: 6, fontSize: 13, fontWeight: 650 }}>{label}<input required={key === "code" || key === "name"} type={key === "openingBalance" || key === "creditLimit" ? "number" : "text"} min={key === "openingBalance" || key === "creditLimit" ? "0" : undefined} value={draft[key]} onChange={e => setDraft(prev => ({ ...prev, [key]: e.target.value }))} style={{ border: "1px solid #cbd5e1", borderRadius: 8, padding: 10, fontSize: 14 }}/></label>)}
          </div>
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 22 }}><button type="button" onClick={() => setShowForm(false)} style={{ border: "1px solid #cbd5e1", background: "white", borderRadius: 9, padding: "10px 14px", cursor: "pointer" }}>Cancel</button><button type="submit" style={{ border: 0, background: "#1d4ed8", color: "white", borderRadius: 9, padding: "10px 14px", fontWeight: 700, cursor: "pointer" }}>Save preview record</button></div>
        </form>
      </div>}
    </div>
  </div>;
}
