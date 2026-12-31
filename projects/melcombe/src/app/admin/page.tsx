'use client';
import { useState } from 'react';
import { api, fmt, logout, useLive } from '@/components/api';

type Tab = 'staff' | 'rota' | 'locations' | 'attendance' | 'settings';
const TABS: [Tab, string][] = [['staff', 'Staff'], ['rota', 'Rota'], ['locations', 'Locations'], ['attendance', 'Attendance'], ['settings', 'Settings']];

export default function Admin() {
  const [tab, setTab] = useState<Tab>('staff');
  return (
    <>
      <header className="bar"><h1>Melcombe admin</h1><button className="secondary" onClick={logout}>Sign out</button></header>
      <nav className="tabs" role="tablist">
        {TABS.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}
      </nav>
      <div className="wrap">
        {tab === 'staff' && <StaffTab />}
        {tab === 'rota' && <RotaTab />}
        {tab === 'locations' && <LocationsTab />}
        {tab === 'attendance' && <AttendanceTab />}
        {tab === 'settings' && <SettingsTab />}
      </div>
    </>
  );
}

const NEXT: Record<string, [string, string][]> = {
  invited: [['closed', 'Cancel invite']], pending: [['active', 'Approve'], ['rejected', 'Reject']],
  active: [['suspended', 'Suspend'], ['closed', 'Close']], suspended: [['active', 'Reactivate'], ['closed', 'Close']], rejected: [['pending', 'Reopen']], closed: []
};

function StaffTab() {
  const { data, reload } = useLive<{ staff: { id: string; email: string; fullName: string; status: string; documents: { id: string; kind: string; verified: number }[] }[] }>('/api/admin/staff');
  const [msg, setMsg] = useState('');
  async function invite(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const r = await api('/api/admin/staff', 'POST', Object.fromEntries(new FormData(f)));
    setMsg(r.ok ? (r.data.emailSent ? 'Invitation emailed.' : `Staff member created, but no email was sent (${r.data.emailNote}). Configure email in Settings, then re-invite.`) : r.data.error);
    if (r.ok) f.reset();
    reload();
  }
  async function setStatus(id: string, status: string) {
    const r = await api(`/api/admin/staff/${id}`, 'PATCH', { status });
    if (!r.ok) setMsg(r.data.error);
    reload();
  }
  return (
    <>
      <form onSubmit={invite} className="card row">
        <input className="grow" name="fullName" placeholder="Full name" required />
        <input className="grow" name="email" type="email" placeholder="Email" required />
        <button type="submit">Invite</button>
      </form>
      {msg && <p role="status">{msg}</p>}
      {data?.staff.map((s) => (
        <div className="card" key={s.id}>
          <div className="row"><strong className="grow">{s.fullName}</strong><span className={`pill ${s.status}`}>{s.status}</span></div>
          <div className="muted">{s.email}</div>
          {s.documents.map((d) => (
            <div key={d.id} className="row">
              <a href={`/api/documents/${d.id}`} target="_blank" rel="noreferrer">{d.kind}</a>
              <span className={`pill ${d.verified ? 'active' : ''}`}>{d.verified ? 'verified' : 'unverified'}</span>
              <button className="secondary" onClick={async () => { await api(`/api/admin/documents/${d.id}`, 'PATCH', { verified: !d.verified }); reload(); }}>{d.verified ? 'Unverify' : 'Verify'}</button>
            </div>
          ))}
          <div className="row" style={{ marginTop: 8 }}>
            {NEXT[s.status].map(([to, label]) => <button key={to} className={to === 'closed' || to === 'rejected' || to === 'suspended' ? 'danger' : ''} onClick={() => setStatus(s.id, to)}>{label}</button>)}
          </div>
        </div>
      ))}
    </>
  );
}

const mondayOf = (d: Date) => { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7)); return x.toISOString().slice(0, 10); };
const shiftWeek = (w: string, n: number) => { const x = new Date(w + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + 7 * n); return x.toISOString().slice(0, 10); };

function RotaTab() {
  const [week, setWeek] = useState(() => mondayOf(new Date()));
  const { data, reload } = useLive<{ rota: { id: string; published: number } | null; shifts: { id: string; startsAt: string; endsAt: string; location: string; description: string | null; assignees: { userId: string; fullName: string; response: string }[] }[] }>(`/api/admin/rotas?weekStart=${week}`);
  const locs = useLive<{ locations: { id: string; name: string }[] }>('/api/admin/locations').data;
  const staff = useLive<{ staff: { id: string; fullName: string; status: string }[] }>('/api/admin/staff').data;
  const [msg, setMsg] = useState('');
  const active = staff?.staff.filter((s) => s.status === 'active') ?? [];

  async function createRota() { const r = await api('/api/admin/rotas', 'POST', { weekStart: week }); setMsg(r.ok ? '' : r.data.error); reload(); }
  async function addShift(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget, v = Object.fromEntries(new FormData(f)) as Record<string, string>;
    // datetime-local is entered as London wall-clock time; convert via the browser's zone only if it is London, otherwise build the offset explicitly.
    const toIso = (local: string) => londonToIso(local);
    const r = await api(`/api/admin/rotas/${data!.rota!.id}/shifts`, 'POST', {
      locationId: v.locationId, startsAt: toIso(v.startsAt), endsAt: toIso(v.endsAt), description: v.description || undefined, staffIds: v.staffId ? [v.staffId] : []
    });
    setMsg(r.ok ? '' : r.data.error);
    if (r.ok) f.reset();
    reload();
  }
  return (
    <>
      <div className="row card">
        <button className="secondary" onClick={() => setWeek(shiftWeek(week, -1))}>◀</button>
        <strong className="grow">Week of {week}</strong>
        <button className="secondary" onClick={() => setWeek(shiftWeek(week, 1))}>▶</button>
      </div>
      {msg && <p role="alert" className="err">{msg}</p>}
      {!data?.rota && <button onClick={createRota}>Create rota for this week</button>}
      {data?.rota && (
        <>
          <div className="row">
            <span className={`pill ${data.rota.published ? 'active' : ''}`}>{data.rota.published ? 'Published' : 'Draft'}</span>
            <button onClick={async () => { const r = await api(`/api/admin/rotas/${data.rota!.id}/publish`, 'POST', { published: !data.rota!.published }); setMsg(r.data.notified ? `${r.data.notified} staff notified.` : ''); reload(); }}>{data.rota.published ? 'Unpublish' : 'Publish'}</button>
          </div>
          {data.shifts.map((s) => (
            <div className="card" key={s.id}>
              <strong>{s.location}</strong> · {fmt(s.startsAt)} – {fmt(s.endsAt)}
              {s.description && <div className="muted">{s.description}</div>}
              {s.assignees.map((a) => (
                <div key={a.userId} className="row">{a.fullName} <span className={`pill ${a.response}`}>{a.response}</span>
                  <button className="secondary" onClick={async () => { await api(`/api/admin/shifts/${s.id}/assign`, 'DELETE', { userId: a.userId }); reload(); }}>Remove</button></div>
              ))}
              <div className="row" style={{ marginTop: 6 }}>
                <select defaultValue="" onChange={async (e) => { if (e.target.value) { const r = await api(`/api/admin/shifts/${s.id}/assign`, 'POST', { userId: e.target.value }); if (!r.ok) setMsg(r.data.error); e.target.value = ''; reload(); } }}>
                  <option value="">Assign staff…</option>
                  {active.filter((u) => !s.assignees.some((a) => a.userId === u.id)).map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                </select>
              </div>
            </div>
          ))}
          <form onSubmit={addShift} className="card">
            <h3>Add shift</h3>
            <label>Location <select name="locationId" required>{locs?.locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></label>
            <div className="row"><label className="grow">Starts (UK time) <input name="startsAt" type="datetime-local" required /></label><label className="grow">Ends (UK time) <input name="endsAt" type="datetime-local" required /></label></div>
            <label>Staff (optional) <select name="staffId" defaultValue=""><option value="">—</option>{active.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}</select></label>
            <label>Notes <input name="description" /></label>
            <button type="submit">Add shift</button>
          </form>
        </>
      )}
    </>
  );
}

/** Interprets a datetime-local value as Europe/London wall-clock time and returns a UTC ISO string. */
function londonToIso(local: string): string {
  const asUtc = Date.parse(local + ':00Z');
  const offsetAt = (t: number) => {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date(t));
    const g = (k: string) => Number(parts.find((p) => p.type === k)!.value);
    return Date.UTC(g('year'), g('month') - 1, g('day'), g('hour'), g('minute')) - Math.floor(t / 60000) * 60000;
  };
  let t = asUtc - offsetAt(asUtc);
  t = asUtc - offsetAt(t);
  return new Date(t).toISOString();
}

function LocationsTab() {
  const { data, reload } = useLive<{ locations: { id: string; name: string; postcode: string | null; geofence_radius_m: number; latitude: number | null }[] }>('/api/admin/locations');
  const [msg, setMsg] = useState('');
  async function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget, v = Object.fromEntries(new FormData(f)) as Record<string, string>;
    const r = await api('/api/admin/locations', 'POST', { name: v.name, address: v.address, postcode: v.postcode, instructions: v.instructions, latitude: v.latitude ? Number(v.latitude) : null, longitude: v.longitude ? Number(v.longitude) : null, geofenceRadiusM: Number(v.geofenceRadiusM) || 100 });
    setMsg(r.ok ? '' : r.data.error);
    if (r.ok) f.reset();
    reload();
  }
  return (
    <>
      {data?.locations.map((l) => <div className="card" key={l.id}><strong>{l.name}</strong> <span className="muted">{l.postcode} · {l.geofence_radius_m} m radius{l.latitude == null && ' · no coordinates (clock-in disabled)'}</span></div>)}
      <form onSubmit={add} className="card">
        <h3>Add location</h3>
        <label>Name <input name="name" required /></label>
        <label>Address <input name="address" /></label>
        <label>Postcode <input name="postcode" /></label>
        <div className="row"><label className="grow">Latitude <input name="latitude" type="number" step="any" /></label><label className="grow">Longitude <input name="longitude" type="number" step="any" /></label><label className="grow">Radius (m) <input name="geofenceRadiusM" type="number" min="10" defaultValue="100" /></label></div>
        <label>Instructions <input name="instructions" /></label>
        <button type="submit">Add</button>
        {msg && <p className="err">{msg}</p>}
      </form>
    </>
  );
}

function AttendanceTab() {
  const { data } = useLive<{ attendance: { id: string; fullName: string; location: string; startsAt: string; clockInAt: string | null; clockOutAt: string | null }[]; failures: { id: string; fullName: string; action: string; distanceM: number | null; occurredAt: string }[] }>('/api/admin/attendance');
  return (
    <>
      <h2>Attendance</h2>
      <table><thead><tr><th>Staff</th><th>Location</th><th>Shift</th><th>In</th><th>Out</th></tr></thead><tbody>
        {data?.attendance.map((a) => <tr key={a.id}><td>{a.fullName}</td><td>{a.location}</td><td>{fmt(a.startsAt)}</td><td>{a.clockInAt ? fmt(a.clockInAt) : '—'}</td><td>{a.clockOutAt ? fmt(a.clockOutAt) : '—'}</td></tr>)}
      </tbody></table>
      <h2>Location failures</h2>
      <table><thead><tr><th>Staff</th><th>Action</th><th>Distance</th><th>When</th></tr></thead><tbody>
        {data?.failures.map((f) => <tr key={f.id}><td>{f.fullName}</td><td>{f.action}</td><td>{f.distanceM == null ? '—' : `${Math.round(f.distanceM)} m`}</td><td>{fmt(f.occurredAt + 'Z')}</td></tr>)}
      </tbody></table>
    </>
  );
}

function SettingsTab() {
  const { data, reload } = useLive<{ from: string; appUrl: string; hasApiKey: boolean }>('/api/admin/config');
  const [msg, setMsg] = useState('');
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget;
    const r = await api('/api/admin/config', 'PUT', Object.fromEntries(new FormData(f)));
    setMsg(r.ok ? 'Saved.' : r.data.error);
    (f.elements.namedItem('resendApiKey') as HTMLInputElement).value = '';
    reload();
  }
  return (
    <form onSubmit={save} className="card" key={data ? 'loaded' : 'loading'}>
      <h3>Email (Resend)</h3>
      <p className="muted">Needed to send invitations and password resets. Push notifications work without it.</p>
      <label>From address <input name="from" defaultValue={data?.from} placeholder="Melcombe <rota@example.com>" /></label>
      <label>Public URL of this portal <input name="appUrl" defaultValue={data?.appUrl} placeholder="https://rota.example.com" /></label>
      <label>Resend API key {data?.hasApiKey && <span className="pill active">set</span>} <input name="resendApiKey" type="password" autoComplete="off" placeholder={data?.hasApiKey ? 'Leave blank to keep current key' : 're_…'} /></label>
      <button type="submit">Save</button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
