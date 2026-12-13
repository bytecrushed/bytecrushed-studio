import React, { useEffect, useState } from 'react';
import { CheckCircle2, Trash2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

export function LoginPage() {
  const { data, loading, error, reload } = useModuleData('login');
  const [settings, setSettings] = useState({});
  const [busy, setBusy] = useState(false);
  const users = data?.users || [];

  useEffect(() => { setSettings(data?.settings || {}); }, [data]);

  const savePolicy = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('login', {
        allowRegistration: settings.allowRegistration !== false,
        requireEmailVerification: settings.requireEmailVerification !== false,
        requireTwoFactor: settings.requireTwoFactor !== false
      });
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const toggle = async (user, active) => {
    try { await ownerApi.module.post('login', { id: Number(user.id), active }, '/toggle'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const verify = async (user) => {
    try { await ownerApi.module.post('login', { id: Number(user.id) }, '/verify-user'); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const remove = async (user) => {
    if (!window.confirm(`Delete member “${user.name || user.email}”?`)) return;
    try { await ownerApi.module.del('login', `/${encodeURIComponent(user.id)}`); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Members" description="Manage member accounts and sign-in policy. Page copy and imagery are edited in Edit Website." />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <div className="grid gap-6 xl:grid-cols-3">
      <SectionCard className="xl:col-span-1" title="Sign-in policy" description="Controls public registration, email verification, and two-factor codes.">
        <div className="space-y-3">
          {[
            ['allowRegistration', 'Allow public registration', 'Visitors can create member accounts.'],
            ['requireEmailVerification', 'Require email verification', 'Members must verify their email before signing in.'],
            ['requireTwoFactor', 'Email two-factor authentication', 'Send a six-digit code when Resend is configured.']
          ].map(([key, label, hint]) => (
            <label key={key} className="flex items-start justify-between gap-4 rounded-md border p-3">
              <span>
                <span className="block text-sm font-medium">{label}</span>
                <span className="block text-xs text-muted-foreground">{hint}</span>
              </span>
              <input type="checkbox" checked={settings[key] !== false} onChange={(event) => setSettings({ ...settings, [key]: event.target.checked })} />
            </label>
          ))}
        </div>
        <div className="mt-4"><Button disabled={busy} onClick={savePolicy}>Save policy</Button></div>
      </SectionCard>

      <SectionCard className="xl:col-span-2" title={`${users.length} member${users.length === 1 ? '' : 's'}`} description="Registered website members.">
        {loading ? <p className="text-sm text-muted-foreground">Loading members...</p> : users.length === 0 ? <EmptyState title="No members yet" description="Members who register on the public site will appear here." action={<Users className="h-5 w-5 text-muted-foreground" />} /> : (
          <DataList>
            {users.map((user) => (
              <DataRow
                key={user.id}
                avatar={String(user.name || user.email || 'M').slice(0, 2).toUpperCase()}
                title={user.name || user.email}
                subtitle={user.email}
                meta={user.created_at ? `Joined ${new Date(user.created_at).toLocaleDateString()}` : ''}
                badge={<Badge variant={user.active ? 'secondary' : 'outline'}>{user.active ? 'Active' : 'Disabled'}</Badge>}
                actions={
                  <>
                    {!user.email_verified ? <Button size="sm" variant="outline" onClick={() => verify(user)}><CheckCircle2 className="h-3.5 w-3.5" /> Verify</Button> : null}
                    <Button size="sm" variant="outline" onClick={() => toggle(user, !user.active)}>{user.active ? 'Disable' : 'Enable'}</Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(user)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                }
              />
            ))}
          </DataList>
        )}
      </SectionCard>
      </div>
    </div>
  );
}
