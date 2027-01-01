'use client';
import { useEffect, useState } from 'react';
import { api, fmt, logout, useLive } from '@/components/api';

type Shift = { id: string; startsAt: string; endsAt: string; description: string | null; status: string; location: string; instructions: string | null; response: string };
const ERRORS: Record<string, string> = {
  outside_geofence: 'You are too far from the location to clock in or out.', too_early: 'It is too early to clock in.',
  already_clocked_in: 'Already clocked in.', not_clocked_in: 'You have not clocked in.', already_clocked_out: 'Already clocked out.',
  cancelled: 'This shift was cancelled.', declined: 'You declined this shift.', not_assigned: 'This shift is not assigned to you.'
};

export default function StaffHome() {
  const me = useLive<{ fullName: string }>('/api/me').data;
  const { data, reload } = useLive<{ shifts: Shift[] }>('/api/me/shifts');
  const notes = useLive<{ notifications: { id: string; title: string; readAt: string | null; createdAt: string }[] }>('/api/me/notifications');
  const docs = useLive<{ documents: { id: string; kind: string; verified: number }[] }>('/api/me/documents');
  const [msg, setMsg] = useState('');
  const [pushState, setPushState] = useState('');

  function clock(id: string, action: 'in' | 'out') {
    setMsg('Getting your location…');
    navigator.geolocation.getCurrentPosition(async (p) => {
      const r = await api(`/api/shifts/${id}/clock`, 'POST', { action, lat: p.coords.latitude, lng: p.coords.longitude });
      setMsg(r.ok ? `Clocked ${action}.` : ERRORS[r.data.error] ?? 'Could not clock ' + action);
      reload();
    }, () => setMsg('Location permission is required to clock in or out.'), { enableHighAccuracy: true, timeout: 15000 });
  }
  async function respond(id: string, response: 'accepted' | 'declined') { await api(`/api/shifts/${id}/respond`, 'POST', { response }); reload(); }
  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch('/api/me/documents', { method: 'POST', body: new FormData(e.currentTarget) });
    setMsg(res.ok ? 'Document uploaded.' : (await res.json()).error);
    e.currentTarget.reset();
    docs.reload();
  }
  async function enablePush() {
    try {
      if (!('PushManager' in window)) return setPushState('Push is not supported on this device/browser.');
      if ((await Notification.requestPermission()) !== 'granted') return setPushState('Notifications were blocked.');
      const reg = await navigator.serviceWorker.ready;
      const { data: k } = await api('/api/push/key');
      const b64 = k.publicKey.replace(/-/g, '+').replace(/_/g, '/');
      const key = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
      const r = await api('/api/push/subscribe', 'POST', sub.toJSON());
      setPushState(r.ok ? 'Notifications enabled on this device.' : 'Could not save subscription.');
    } catch { setPushState('Could not enable notifications.'); }
  }
  useEffect(() => { if (msg === 'Clocked in.' || msg === 'Clocked out.') { const t = setTimeout(() => setMsg(''), 4000); return () => clearTimeout(t); } }, [msg]);

  const unread = notes.data?.notifications.filter((n) => !n.readAt).length ?? 0;
  return (
    <>
      <header className="bar"><h1>Hello{me ? `, ${me.fullName}` : ''}</h1><button className="secondary" onClick={logout}>Sign out</button></header>
      <div className="wrap">
        {msg && <p role="status" className="card">{msg}</p>}
        <h2>My shifts</h2>
        {data?.shifts.length === 0 && <p className="muted">No shifts assigned yet.</p>}
        {data?.shifts.map((s) => (
          <div className="card" key={s.id}>
            <strong>{s.location}</strong> <span className={`pill ${s.response}`}>{s.response}</span>{s.status !== 'open' && <span className="pill closed">{s.status}</span>}
            <div>{fmt(s.startsAt)} – {fmt(s.endsAt)}</div>
            {s.description && <div className="muted">{s.description}</div>}
            {s.instructions && <div className="muted">Instructions: {s.instructions}</div>}
            <div className="row" style={{ marginTop: 8 }}>
              <button onClick={() => respond(s.id, 'accepted')} disabled={s.response === 'accepted'}>Accept</button>
              <button className="secondary" onClick={() => respond(s.id, 'declined')} disabled={s.response === 'declined'}>Decline</button>
              <button onClick={() => clock(s.id, 'in')} disabled={s.status !== 'open'}>Clock in</button>
              <button className="secondary" onClick={() => clock(s.id, 'out')} disabled={s.status !== 'open'}>Clock out</button>
            </div>
          </div>
        ))}
        <h2>Notifications {unread > 0 && <span className="pill">{unread} new</span>}</h2>
        <div className="card">
          {notes.data?.notifications.length === 0 && <span className="muted">Nothing yet.</span>}
          {notes.data?.notifications.slice(0, 10).map((n) => <div key={n.id} style={{ fontWeight: n.readAt ? 400 : 600 }}>{n.title} <span className="muted">{fmt(n.createdAt + 'Z')}</span></div>)}
          <div className="row" style={{ marginTop: 8 }}>
            <button className="secondary" onClick={async () => { await api('/api/me/notifications', 'POST'); notes.reload(); }}>Mark all read</button>
            <button onClick={enablePush}>Enable push on this device</button>
          </div>
          {pushState && <p className="muted">{pushState}</p>}
        </div>
        <h2>My documents</h2>
        <div className="card">
          {docs.data?.documents.map((d) => <div key={d.id}><a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer">{d.kind}</a> <span className={`pill ${d.verified ? 'active' : ''}`}>{d.verified ? 'verified' : 'awaiting review'}</span></div>)}
          <form onSubmit={upload} className="row" style={{ marginTop: 8 }}>
            <input className="grow" name="kind" placeholder="Type, e.g. dbs or id" required pattern="[a-z0-9_\-]{1,40}" title="lowercase letters, numbers, - or _" />
            <input className="grow" name="file" type="file" accept="application/pdf,image/jpeg,image/png" required />
            <button type="submit">Upload</button>
          </form>
          <p className="muted">PDF, JPEG or PNG, up to 5 MB.</p>
        </div>
      </div>
    </>
  );
}
