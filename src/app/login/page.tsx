"use client";

import { FormEvent, useState } from "react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(typeof payload.error === "string" ? payload.error : "Login failed.");
        return;
      }

      const requested = new URLSearchParams(window.location.search).get("next");
      const safeNext = requested && requested.startsWith("/") && !requested.startsWith("//") && !requested.includes("\\")
        ? requested
        : "/";
      window.location.assign(safeNext);
    } catch {
      setError("Unable to contact login service. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "#f1f5f9", color: "#172b4d" }}>
      <section style={{ width: "min(420px, 100%)", background: "#fff", border: "1px solid #e2e8f0", borderRadius: 18, padding: 28, boxShadow: "0 16px 44px rgba(15,23,42,.08)" }}>
        <div style={{ width: 48, height: 48, borderRadius: 12, display: "grid", placeItems: "center", background: "#1d4ed8", color: "#fff", fontWeight: 800, fontSize: 18, marginBottom: 18 }}>AI</div>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>AI TRADING ERP</h1>
        <p style={{ margin: "8px 0 24px", color: "#64748b" }}>Sign in to your account</p>
        <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
          <label style={{ display: "grid", gap: 7, fontSize: 13, fontWeight: 700 }}>Username
            <input autoComplete="username" required maxLength={80} value={username} onChange={e => setUsername(e.target.value)} style={{ boxSizing: "border-box", width: "100%", border: "1px solid #cbd5e1", borderRadius: 9, padding: 12, fontSize: 15 }} />
          </label>
          <label style={{ display: "grid", gap: 7, fontSize: 13, fontWeight: 700 }}>Password
            <input type="password" autoComplete="current-password" required maxLength={256} value={password} onChange={e => setPassword(e.target.value)} style={{ boxSizing: "border-box", width: "100%", border: "1px solid #cbd5e1", borderRadius: 9, padding: 12, fontSize: 15 }} />
          </label>
          {error && <p role="alert" style={{ margin: 0, padding: 10, borderRadius: 8, background: "#fee2e2", color: "#991b1b", fontSize: 13 }}>{error}</p>}
          <button type="submit" disabled={busy} style={{ marginTop: 4, border: 0, borderRadius: 9, padding: 13, background: busy ? "#93a9e8" : "#1d4ed8", color: "#fff", fontSize: 15, fontWeight: 750, cursor: busy ? "wait" : "pointer" }}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
        <p style={{ color: "#94a3b8", fontSize: 12, margin: "18px 0 0" }}>Access is managed by your ERP administrator.</p>
      </section>
    </main>
  );
}
