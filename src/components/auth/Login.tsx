import { useState } from 'react';
import { apiJson, saveToken } from '../../services/api';
import type { Company } from '../../types';
import type { AuthData } from '../../hooks/useWorkspace';
import { Field } from '../common';

interface Props { onAuth: (data: AuthData) => void; }

export default function Login({ onAuth }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [form, setForm] = useState({ name: '', email: 'demo@buildestimate.local', password: 'demo1234', companyName: 'My Construction Company' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const update = (key: keyof typeof form, value: string) => setForm(current => ({ ...current, [key]: value }));

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await apiJson<{ token: string; user: AuthData['user']; company?: Company }>(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify(form),
      });
      saveToken(data.token);
      onAuth({ user: data.user, company: data.company });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-screen">
    <div className="auth-card">
      <div className="brand auth-brand"><div className="brandmark">B</div><div><b>BuildEstimate</b><span>Construction SaaS</span></div></div>
      <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
      <p>{mode === 'login' ? 'Sign in to your construction workspace.' : 'Set up your construction workspace.'}</p>
      {mode === 'register' && <>
        <Field label="Your name"><input value={form.name} onChange={e => update('name', e.target.value)} placeholder="Your name" /></Field>
        <Field label="Company name"><input value={form.companyName} onChange={e => update('companyName', e.target.value)} /></Field>
      </>}
      <Field label="Email"><input type="email" value={form.email} onChange={e => update('email', e.target.value)} /></Field>
      <Field label="Password"><input type="password" value={form.password} onChange={e => update('password', e.target.value)} /></Field>
      {mode === 'login' && <div className="demo-hint">Demo account: <b>demo@buildestimate.local</b> / <b>demo1234</b></div>}
      {error && <div className="api-alert">{error}</div>}
      <button className="primary full" disabled={busy} onClick={submit}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      <button className="link auth-toggle" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create a new account' : 'Already have an account? Sign in'}</button>
    </div>
  </div>;
}
