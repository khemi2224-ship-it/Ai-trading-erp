'use client';
import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [username,setUsername] = useState('');
  const [password,setPassword] = useState('');
  const [error,setError] = useState('');
  const [busy,setBusy] = useState(false);
  const router = useRouter();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const response = await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Login failed');
      router.replace(data.redirectTo || '/dashboard'); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : 'Login failed'); }
    finally { setBusy(false); }
  }
  return <main className="login-shell"><form className="login-card" onSubmit={submit}>
    <div className="brand-mark">AI</div><p className="eyebrow">PAKISTANI TRADING MANAGEMENT</p><h1>AI TRADING</h1><p className="muted">Sign in to your business workspace</p>
    <label>Username<input autoComplete="username" value={username} onChange={e=>setUsername(e.target.value)} required maxLength={80}/></label>
    <label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required maxLength={200}/></label>
    {error && <p className="error-text" role="alert">{error}</p>}
    <button disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button><small>Secure access for authorized employees only.</small>
  </form></main>;
}
