'use client';
import { useState } from 'react';

export default function Login() {
  const [error, setError] = useState('');
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget)))
    });
    if (res.ok) location.href = '/';
    else setError((await res.json()).error ?? 'Sign-in failed');
  }
  return (
    <main>
      <h1>Sign in</h1>
      <form onSubmit={submit}>
        <label>Email <input name="email" type="email" required autoComplete="username" /></label><br />
        <label>Password <input name="password" type="password" required autoComplete="current-password" /></label><br />
        <button type="submit">Sign in</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}
