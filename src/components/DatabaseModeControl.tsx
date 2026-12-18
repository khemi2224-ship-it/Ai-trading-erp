'use client';

import { useCallback, useEffect, useState } from 'react';

type ModeState = { mode: 'LIVE' | 'TEST'; testModeAvailable: boolean; ownerPreviewMode: boolean };

/** Super Admin-only control. Unknown status is always visible and never treated as LIVE. */
export default function DatabaseModeControl() {
  const [state, setState] = useState<ModeState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/settings/database-mode', { cache: 'no-store' });
      if (!response.ok) throw new Error('Database mode status could not be verified.');
      const data = await response.json();
      if (data.mode !== 'LIVE' && data.mode !== 'TEST') throw new Error('Server returned an invalid database mode.');
      setState({ mode: data.mode, testModeAvailable: data.testModeAvailable === true, ownerPreviewMode: data.ownerPreviewMode === true });
      setError('');
    } catch (e) {
      setState(null);
      setError(e instanceof Error ? e.message : 'Database mode status unavailable.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function changeMode(mode: 'LIVE' | 'TEST') {
    if (busy || !state || (mode === 'TEST' && !state.testModeAvailable)) return;
    setBusy(true); setError('');
    try {
      const response = await fetch('/api/settings/database-mode', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Database mode change failed.');
      window.location.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Database mode change failed.');
      setBusy(false);
      await load();
    }
  }

  const label = state?.mode === 'TEST'
    ? (state.ownerPreviewMode ? 'TEST MODE · DUMMY DATA · PREVIEW LOCK' : 'TEST MODE · DUMMY DATA')
    : state?.mode === 'LIVE'
      ? 'LIVE MODE · REAL BUSINESS DATA'
      : 'MODE UNKNOWN · TRANSACTIONS NOT VERIFIED';
  const color = state?.mode === 'TEST' ? '#9a3412' : state?.mode === 'LIVE' ? '#166534' : '#991b1b';

  return <div aria-label="Database mode" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
    <strong role="status" aria-live="polite" style={{fontSize:12,color,border:'1px solid currentColor',borderRadius:6,padding:'5px 8px'}}>{label}</strong>
    {state ? <>
      {!state.ownerPreviewMode ? <button type="button" disabled={busy || state.mode==='LIVE'} onClick={() => void changeMode('LIVE')}>Live Mode</button> : null}
      <button type="button" disabled={busy || state.mode==='TEST' || !state.testModeAvailable} title={!state.testModeAvailable?'Configure a separate TEST_DATABASE_URL before enabling Test Mode.':''} onClick={() => void changeMode('TEST')}>Test Mode</button>
    </> : <button type="button" disabled={busy} onClick={() => void load()}>Retry mode check</button>}
    {error ? <span role="alert" style={{fontSize:12,color:'#b91c1c'}}>{error}</span> : null}
  </div>;
}
