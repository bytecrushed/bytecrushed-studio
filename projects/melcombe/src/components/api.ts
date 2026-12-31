'use client';
import { useCallback, useEffect, useState } from 'react';

export async function api<T = any>(url: string, method = 'GET', body?: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) location.href = '/login';
  return { ok: res.ok, status: res.status, data };
}

/** Loads a resource and reloads it whenever the server reports a change (SSE), or on tab focus as a fallback. */
export function useLive<T>(url: string): { data: T | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const reload = useCallback(() => { api<T>(url).then((r) => r.ok && setData(r.data)); }, [url]);
  useEffect(() => {
    reload();
    const es = new EventSource('/api/events');
    es.addEventListener('change', reload);
    window.addEventListener('focus', reload);
    return () => { es.close(); window.removeEventListener('focus', reload); };
  }, [reload]);
  return { data, reload };
}

export const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', dateStyle: 'medium', timeStyle: 'short' });

export async function logout() { await api('/api/auth/logout', 'POST'); location.href = '/login'; }
