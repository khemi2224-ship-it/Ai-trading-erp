'use client';
import { FormEvent, useCallback, useEffect, useState } from 'react';

type Vehicle = { id: string; registration_number: string; vehicle_name: string; driver_name: string; driver_contact: string | null; is_active: boolean };
const blank = { registrationNumber: '', vehicleName: '', driverName: '', driverContact: '' };

export default function VehiclesManager() {
  const [items, setItems] = useState<Vehicle[]>([]);
  const [form, setForm] = useState(blank);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (q = '') => {
    const response = await fetch(`/api/vehicles?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load vehicles.');
    setItems(data.vehicles);
  }, []);
  useEffect(() => { load().catch(e => setError(e.message)); }, [load]);

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/vehicles', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Vehicle save failed.');
      setForm(blank); await load(query);
    } catch (e) { setError(e instanceof Error ? e.message : 'Vehicle save failed.'); }
    finally { setBusy(false); }
  }
  async function toggle(vehicle: Vehicle) {
    setError('');
    try {
      const response = await fetch('/api/vehicles', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: vehicle.id, isActive: !vehicle.is_active }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Vehicle update failed.');
      await load(query);
    } catch (e) { setError(e instanceof Error ? e.message : 'Vehicle update failed.'); }
  }
  return <div className="customer-workspace">
    <section className="notice-card customer-form-card"><h2>Add Vehicle</h2><p className="muted">Save each vehicle and its driver. Inactive vehicles remain in old records and can be excluded from new dispatches.</p>
      <form className="customer-form" onSubmit={save}>
        <label>Registration Number *<input required value={form.registrationNumber} onChange={e => setForm({ ...form, registrationNumber: e.target.value })} placeholder="e.g. ABC-123" /></label>
        <label>Vehicle Name / Type *<input required value={form.vehicleName} onChange={e => setForm({ ...form, vehicleName: e.target.value })} placeholder="e.g. Mazda / Suzuki" /></label>
        <label>Driver Name *<input required value={form.driverName} onChange={e => setForm({ ...form, driverName: e.target.value })} /></label>
        <label>Driver Contact<input value={form.driverContact} onChange={e => setForm({ ...form, driverContact: e.target.value })} /></label>
        <div className="wide-field"><button className="primary-action" disabled={busy}>{busy ? 'Saving…' : 'Save Vehicle'}</button></div>
      </form>
    </section>
    <section className="notice-card customer-list-card"><div className="list-heading"><div><h2>Vehicle Register</h2><p className="muted">{items.length} record(s) shown</p></div><div className="search-wrap"><input value={query} placeholder="Search registration, vehicle or driver…" onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') load(query).catch(x => setError(x.message)); }} /><button type="button" onClick={() => load(query).catch(x => setError(x.message))}>Search</button></div></div>
      {error && <p className="error-text customer-error">{error}</p>}
      <div className="table-scroll"><table className="data-table"><thead><tr><th>Registration</th><th>Vehicle</th><th>Driver</th><th>Driver Contact</th><th>Status</th><th>Action</th></tr></thead><tbody>
        {items.map(v => <tr key={v.id}><td><b>{v.registration_number}</b></td><td>{v.vehicle_name}</td><td>{v.driver_name}</td><td>{v.driver_contact || '—'}</td><td><span className={v.is_active ? 'status-active' : 'status-inactive'}>{v.is_active ? 'Active' : 'Inactive'}</span></td><td><button className="text-action" onClick={() => toggle(v)}>{v.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>)}
        {!items.length && <tr><td colSpan={6} className="empty-cell">No vehicles found.</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
}
