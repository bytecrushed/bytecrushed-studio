'use client';
import { useState } from 'react';

export default function Accept() {
  const [msg, setMsg] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const token = new URLSearchParams(location.search).get('token') ?? '';
    const password = String(new FormData(e.currentTarget).get('password'));
    const res = await fetch('/api/auth/accept', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, password }) });
    setMsg(res.ok ? 'Password set. You can now sign in.' : (await res.json()).error);
  }
  return (
    <main>
      <h1>Set your password</h1>
      <form onSubmit={submit}>
        <label>New password (12+ characters) <input name="password" type="password" minLength={12} required autoComplete="new-password" /></label>
        <button type="submit">Save</button>
        {msg && <p role="status">{msg}</p>}
      </form>
      <p><a href="/login">Sign in</a></p>
    </main>
  );
}
