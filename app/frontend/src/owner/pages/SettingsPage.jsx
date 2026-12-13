import React, { useState } from 'react';
import { Monitor, Moon, Pencil, Sun } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard } from '../components/ui.jsx';
import { ownerApi } from '../lib/api.js';

const MODES = [
  { id: 'auto', label: 'Auto', description: 'Matches the visitor device', icon: Monitor },
  { id: 'light', label: 'Light', description: 'Always bright surfaces', icon: Sun },
  { id: 'dark', label: 'Dark', description: 'Always dark surfaces', icon: Moon }
];

export function SettingsPage({ project, bootstrap, navigate, reload }) {
  const [mode, setMode] = useState(project?.themeMode || 'auto');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      await ownerApi.saveSettings({ themeMode: mode });
      setMessage('Appearance saved.');
      await reload();
    } catch (err) {
      setMessage(err.message || 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Site Settings"
        description="Appearance and navigation only. Site text, logo, contact details, and images are edited in Edit Website."
        actions={
          <Button variant="outline" onClick={() => navigate('edit')}>
            <Pencil className="h-4 w-4" /> Site Text & Images
          </Button>
        }
      />

      <div className="grid gap-6 2xl:grid-cols-2">
      <SectionCard title="Visitor appearance" description="Choose how the public website responds to the visitor's colour preference.">
        <div className="grid gap-3 sm:grid-cols-3">
          {MODES.map((option) => {
            const Icon = option.icon;
            const active = mode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setMode(option.id)}
                className={`rounded-lg border p-4 text-left transition-colors ${active ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'bg-background hover:bg-accent/50'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-semibold"><Icon className="h-4 w-4 text-primary" />{option.label}</span>
                  {active ? <Badge variant="secondary" className="text-[10px]">Active</Badge> : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{option.description}</p>
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button disabled={busy} onClick={save}>{busy ? 'Saving...' : 'Save appearance'}</Button>
          {message ? <span className="text-xs text-muted-foreground">{message}</span> : null}
        </div>
      </SectionCard>

      <SectionCard title="Auto-generated navigation" description="Navigation follows installed page modules and module order.">
        {bootstrap?.nav?.length ? (
          <div className="flex flex-wrap gap-2">
            {bootstrap.nav.map((item, index) => (
              <span key={`${item.href}-${index}`} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/30 px-2.5 py-1 text-xs">
                <span className="font-medium">{index + 1}. {item.label}</span>
                <span className="font-mono text-[10px] text-muted-foreground">{item.href}</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No page modules are installed yet.</p>
        )}
      </SectionCard>
      </div>
    </div>
  );
}
