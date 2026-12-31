'use client';

import { useCallback, useEffect, useState } from 'react';

interface AppRuntime {
  state: string;
  port: number | null;
  url: string | null;
  restarts: number;
}

interface AppRow {
  slug: string;
  name: string;
  projectDir: string;
  startCommand: string;
  healthPath: string;
  runtime: AppRuntime | null;
}

const EMPTY = { slug: '', name: '', projectDir: '', startCommand: 'npm start', healthPath: '/api/health' };

export function AdminCustomApps() {
  const [apps, setApps] = useState<AppRow[]>([]);
  const [root, setRoot] = useState('');
  const [form, setForm] = useState(EMPTY);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const res = await fetch('/api/admin/apps', { cache: 'no-store' });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setApps(data.apps);
      setRoot(data.root);
    } else {
      setMessage(data.error || 'Failed to load apps');
    }
  }, []);

  useEffect(() => {
    void load();
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [load]);

  async function register(event: React.FormEvent) {
    event.preventDefault();
    setBusy('register');
    const res = await fetch('/api/admin/apps', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(form)
    });
    const data = await res.json().catch(() => ({}));
    setBusy('');
    if (!res.ok) {
      setMessage(data.error || 'Registration failed');
      return;
    }
    setMessage(data.warnings?.length ? `Registered. ${data.warnings.join(' ')}` : 'Registered.');
    setForm(EMPTY);
    await load();
  }

  async function act(slug: string, action: 'start' | 'stop' | 'restart' | 'build') {
    setBusy(`${slug}:${action}`);
    const res = await fetch(`/api/admin/apps/${slug}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action })
    });
    const data = await res.json().catch(() => ({}));
    setBusy('');
    setMessage(res.ok ? `${slug}: ${action} done.` : `${slug}: ${data.error || data.output || 'failed'}`);
    await load();
  }

  async function unregister(slug: string) {
    if (!window.confirm(`Unregister ${slug}? Its files and data are kept.`)) return;
    await fetch(`/api/admin/apps/${slug}`, { method: 'DELETE' });
    await load();
  }

  const field = (key: keyof typeof EMPTY, label: string, placeholder = '') => (
    <label className="block text-sm">
      <span className="text-[var(--ink-muted)]">{label}</span>
      <input
        className="bc-input mt-1 w-full"
        value={form[key]}
        placeholder={placeholder}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        required
      />
    </label>
  );

  return (
    <div className="space-y-8">
      {message ? <p className="bc-surface rounded-lg p-3 text-sm">{message}</p> : null}

      <section className="space-y-3">
        {apps.length === 0 ? <p className="text-sm text-[var(--ink-muted)]">No custom apps registered yet.</p> : null}
        {apps.map((app) => {
          const state = app.runtime?.state ?? 'stopped';
          const disabled = Boolean(busy);
          return (
            <div key={app.slug} className="bc-surface rounded-xl p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">
                    {app.name} <span className="font-mono-label text-xs text-[var(--ink-muted)]">{app.slug}</span>
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {state}
                    {app.runtime?.port ? ` · port ${app.runtime.port}` : ''}
                    {app.runtime?.restarts ? ` · ${app.runtime.restarts} restarts` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button className="bc-btn-outline" disabled={disabled} onClick={() => act(app.slug, 'build')}>Build</button>
                  <button className="bc-btn-outline" disabled={disabled} onClick={() => act(app.slug, 'start')}>Start</button>
                  <button className="bc-btn-outline" disabled={disabled} onClick={() => act(app.slug, 'restart')}>Restart</button>
                  <button className="bc-btn-outline" disabled={disabled} onClick={() => act(app.slug, 'stop')}>Stop</button>
                  <button className="bc-btn-outline" disabled={disabled} onClick={() => unregister(app.slug)}>Unregister</button>
                </div>
              </div>
              <div className="mt-2 font-mono-label text-xs text-[var(--ink-muted)]">
                {app.projectDir} · {app.startCommand} · {app.healthPath}
              </div>
            </div>
          );
        })}
      </section>

      <form onSubmit={register} className="bc-surface space-y-3 rounded-xl p-4">
        <h2 className="font-display text-xl">Register an existing app</h2>
        <p className="text-xs text-[var(--ink-muted)]">
          The folder must be inside {root || 'the apps root'}. Registration never changes or copies files.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {field('slug', 'Slug', 'melcombe')}
          {field('name', 'Name', 'Melcombe')}
          {field('projectDir', 'Folder (relative to apps root)', 'melcombe')}
          {field('startCommand', 'Start command', 'npm start')}
          {field('healthPath', 'Health path', '/api/health')}
        </div>
        <button className="bc-btn" disabled={busy === 'register'} type="submit">
          Register
        </button>
      </form>
    </div>
  );
}
