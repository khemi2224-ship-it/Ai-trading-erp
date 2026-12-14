'use client';

import { useCallback, useEffect, useState } from 'react';
import { csvCell } from '@/lib/csv';

type AuditResult = { key: string; title: string; detail: string; endpoint: string; params: 'range' | 'asOf'; data?: any; error?: string; loading?: boolean };
type DetailRow = Record<string, any>;
function getDetailRows(data: any): DetailRow[] {
  if (!data || typeof data !== 'object') return [];
  for (const key of ['rows','reconciliation','accounts','parties','exceptions','items','results','entries']) {
    if (Array.isArray(data[key])) return data[key].filter((x: any) => x && typeof x === 'object').map((x: any) => x as DetailRow);
  }
  return [];
}
function downloadCsv(filename: string, headers: string[], rows: any[][]) {
  const csv = [headers, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob); const link = document.createElement('a');
  link.href = url; link.download = filename; link.click(); URL.revokeObjectURL(url);
}
function exportAudit(item: AuditResult) {
  const rows = getDetailRows(item.data);
  const keys = Array.from(new Set(rows.flatMap(row => Object.keys(row))));
  const headers = ['Audit', ...keys];
  const values = rows.map(row => [item.title, ...keys.map(key => row[key])]);
  if (!rows.length) { headers.push('Summary'); values.push([item.title, item.data?.summary || item.error || 'No detail rows returned']); }
  downloadCsv(`AI-TRADING-${item.key}-audit.csv`, headers, values);
}
function exportAll(items: AuditResult[]) {
  const rows: any[][] = []; const keys = new Set<string>();
  for (const item of items) for (const row of getDetailRows(item.data)) for (const key of Object.keys(row)) keys.add(key);
  const columns = Array.from(keys);
  for (const item of items) {
    const details = getDetailRows(item.data);
    if (details.length) for (const row of details) rows.push([item.title, ...columns.map(key => row[key])]);
    else if (item.data || item.error) rows.push([item.title, ...columns.map(() => ''), item.error || JSON.stringify(item.data?.summary || {})]);
  }
  downloadCsv('AI-TRADING-reconciliation-audit-all.csv', ['Audit', ...columns, 'Status / Summary'], rows);
}
const initial: AuditResult[] = [
  { key: 'stock', title: 'Stock Ledger vs Warehouse Stock', detail: 'Saleable and damaged quantity balances by product and warehouse.', endpoint: '/api/inventory/reconciliation', params: 'range' },
  { key: 'stock-gl', title: 'Stock vs Accounting', detail: 'Stock movement value compared with inventory asset journal postings.', endpoint: '/api/inventory/accounting-reconciliation', params: 'range' },
  { key: 'cash-bank', title: 'Cash & Bank vs General Ledger', detail: 'Cash and bank book balances compared with mapped GL accounts.', endpoint: '/api/cash-bank/reconciliation', params: 'asOf' },
  { key: 'parties', title: 'Customer & Vendor vs General Ledger', detail: 'Receivables and payables subledgers compared with control accounts.', endpoint: '/api/party-ledger/reconciliation', params: 'asOf' },
  { key: 'damage', title: 'Damage & Wastage Write-off', detail: 'Write-off entry, stock ledger and expense/asset journal linkage.', endpoint: '/api/damage-stock/reconciliation', params: 'range' },
];
function countSummary(data: any) {
  const s = data?.summary || {};
  const possible = ['exceptions', 'missingJournalCount', 'valueMismatchCount', 'unpostedJournalCount', 'mismatchCount', 'sourceWithoutJournalCount', 'bookGlMismatchCount', 'storedBalanceMismatchCount'];
  const keys = possible.filter(k => typeof s[k] === 'number');
  if (keys.length) return keys.reduce((n, k) => n + Number(s[k] || 0), 0);
  if (typeof s.reconciled === 'number' && typeof s.entries === 'number') return Math.max(0, s.entries - s.reconciled);
  if (typeof s.reconciledCount === 'number' && typeof s.sourcesReturned === 'number') return Math.max(0, s.sourcesReturned - s.reconciledCount - Number(s.nonJournalOperationCount || 0));
  return null;
}
function recordCount(data: any) {
  const s = data?.summary || {};
  for (const k of ['combinations','sourcesReturned','accountCount','partyCount','entries']) if (typeof s[k] === 'number') return s[k];
  return Array.isArray(data?.rows) ? data.rows.length : Array.isArray(data?.reconciliation) ? data.reconciliation.length : Array.isArray(data?.accounts) ? data.accounts.length : null;
}
export default function ReconciliationAuditDashboard() {
  const today = new Date().toISOString().slice(0, 10);
  const [asOf, setAsOf] = useState(today);
  const [from, setFrom] = useState(today.slice(0, 8) + '01');
  const [to, setTo] = useState(today);
  const [items, setItems] = useState<AuditResult[]>(initial.map(x => ({ ...x, loading: false })));
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState<string[]>([]);
  const load = useCallback(async () => {
    setBusy(true);
    setItems(initial.map(x => ({ ...x, loading: true })));
    const results = await Promise.all(initial.map(async item => {
      const qs = new URLSearchParams(item.params === 'asOf' ? { asOf } : { from, to });
      try {
        const response = await fetch(`${item.endpoint}?${qs.toString()}`, { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
        return { ...item, data, loading: false };
      } catch (e) {
        return { ...item, error: e instanceof Error ? e.message : 'Could not load this audit.', loading: false };
      }
    }));
    setItems(results);
    setBusy(false);
  }, [asOf, from, to]);
  useEffect(() => { void load(); }, [load]);
  const available = items.filter(x => x.data);
  const exceptions = available.reduce((n, x) => n + (countSummary(x.data) ?? 0), 0);
  const failed = items.filter(x => x.error).length;
  const toggleDetails = (key: string) => setExpanded(current => current.includes(key) ? current.filter(x => x !== key) : [...current, key]);
  return <div className="audit-dashboard">
    <div className="notice-card audit-controls">
      <div><b>Audit period</b><p className="muted">Stock and write-off audits use the date range. Cash/Bank and party balances use the as-of date.</p></div>
      <label>From <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} /></label>
      <label>To <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} /></label>
      <label>As of <input type="date" value={asOf} onChange={e => setAsOf(e.target.value)} /></label>
      <button className="primary-button" type="button" disabled={busy || !from || !to || from > to || !asOf} onClick={() => void load()}>{busy ? 'Checking…' : 'Refresh all audits'}</button>
    </div>
    <div className="stats-grid audit-summary">
      <article className="stat-card"><span>Audits available</span><strong>{available.length} / {initial.length}</strong></article>
      <article className="stat-card"><span>Reported exceptions</span><strong>{exceptions.toLocaleString('en-PK')}</strong></article>
      <article className="stat-card"><span>Audits with access/load errors</span><strong>{failed}</strong></article>
    </div>
    <div className="audit-export-row"><button type="button" className="primary-button" disabled={!available.length} onClick={() => exportAll(items)}>Export all audit details (CSV)</button><span className="muted">Exports returned report rows; unavailable modules are marked in the combined file.</span></div>
    <div className="audit-grid">{items.map(item => {
      const rows = item.data ? recordCount(item.data) : null;
      const issues = item.data ? countSummary(item.data) : null;
      return <article className="notice-card audit-card" key={item.key}>
        <div className="audit-card-head"><h2>{item.title}</h2><span className={`audit-status ${item.error ? 'audit-error' : item.data ? 'audit-ok' : ''}`}>{item.loading ? 'Checking' : item.error ? 'Unavailable' : item.data ? 'Loaded' : 'Waiting'}</span></div>
        <p>{item.detail}</p>
        {item.error ? <p className="form-error">{item.error}</p> : item.data ? <div className="audit-metrics"><div><span>Records checked</span><b>{rows === null ? '—' : rows.toLocaleString('en-PK')}</b></div><div><span>Exceptions found</span><b>{issues === null ? '—' : issues.toLocaleString('en-PK')}</b></div></div> : <p className="muted">Waiting for results…</p>}
        {item.data?.summary?.note && <small className="muted">{item.data.summary.note}</small>}
        {item.data && <div className="audit-detail-actions"><button type="button" onClick={() => toggleDetails(item.key)}>{expanded.includes(item.key) ? 'Hide details' : 'View exception details'}</button><button type="button" onClick={() => exportAudit(item)}>Export CSV</button></div>}
        {expanded.includes(item.key) && item.data && <div className="audit-detail-panel"><h3>Returned record details</h3>{getDetailRows(item.data).length ? <div className="audit-table-wrap"><table><thead><tr>{Array.from(new Set(getDetailRows(item.data).flatMap(row => Object.keys(row)))).map(key => <th key={key}>{key}</th>)}</tr></thead><tbody>{getDetailRows(item.data).slice(0, 12).map((row, index) => <tr key={index}>{Array.from(new Set(getDetailRows(item.data).flatMap(itemRow => Object.keys(itemRow)))).map(key => <td key={key}>{row[key] == null ? '—' : typeof row[key] === 'object' ? JSON.stringify(row[key]) : String(row[key])}</td>)}</tr>)}</tbody></table>{getDetailRows(item.data).length > 12 && <small className="muted">Showing first 12 rows here. Export CSV for all {getDetailRows(item.data).length} returned rows.</small>}</div> : <pre>{JSON.stringify(item.data.summary || item.data, null, 2)}</pre>}</div>}
      </article>;
    })}</div>
    <div className="notice-card"><h2>Important</h2><p>This dashboard is read-only. It gathers results from the existing reconciliation reports; it does not edit stock, customer/vendor balances, cash, bank or journal entries. A failed module may indicate that the signed-in role lacks permission for that module.</p></div>
  </div>;
}
