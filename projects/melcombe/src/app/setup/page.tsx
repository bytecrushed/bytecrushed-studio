'use client';
import { useState } from 'react';

export default function Setup() {
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const res = await fetch('/api/setup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(f))
    });
    if (res.ok) location.href = '/';
    else setError((await res.json()).error ?? 'Setup failed');
  }
  return (
    <main>
      <h1>First-time setup</h1>
      <p>Enter the setup code printed in the server console and create the administrator account. Email and push providers can be configured later (invitations and notifications are unavailable until then).</p>
      <form onSubmit={submit}>
        <label>Setup code <input name="code" required autoComplete="off" /></label><br />
        <label>Admin email <input name="email" type="email" required /></label><br />
        <label>Password (12+ characters) <input name="password" type="password" minLength={12} required /></label><br />
        <button type="submit">Create administrator</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
