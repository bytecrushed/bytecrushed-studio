import React, { useMemo, useState } from 'react';
import { Mail, Settings2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

export function ContactPage() {
  const { data, loading, error, reload } = useModuleData('contact');
  const [query, setQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState({ recipientEmail: '', submitButtonLabel: '', successMessage: '' });
  const [busy, setBusy] = useState(false);
  const submissions = data?.submissions || [];
  const settings = data?.settings || {};

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return submissions;
    return submissions.filter((item) => [item.name, item.email, item.subject, item.message].join(' ').toLowerCase().includes(q));
  }, [submissions, query]);

  const openSettings = () => {
    setDraft({
      recipientEmail: settings.recipientEmail || '',
      submitButtonLabel: settings.submitButtonLabel || 'Send Inquiry',
      successMessage: settings.successMessage || ''
    });
    setSettingsOpen(true);
  };

  const saveSettings = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('contact', draft);
      setSettingsOpen(false);
      await reload();
    } catch (err) {
      window.alert(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this inquiry?')) return;
    try {
      await ownerApi.module.del('contact', `/${encodeURIComponent(id)}`);
      await reload();
    } catch (err) {
      window.alert(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inquiries"
        description="Read and manage messages submitted through the Contact page."
        actions={<Button variant="outline" onClick={openSettings}><Settings2 className="h-4 w-4" /> Form settings</Button>}
      />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <SectionCard title={`${submissions.length} inquir${submissions.length === 1 ? 'y' : 'ies'}`} description="Search by sender, subject, or message.">
        <TextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search inquiries..." className="mb-4 max-w-md" />
        {loading ? (
          <p className="text-sm text-muted-foreground">Loading inquiries...</p>
        ) : filtered.length === 0 ? (
          <EmptyState title="No inquiries" description="Messages submitted through the Contact form will appear here." />
        ) : (
          <DataList>
            {filtered.map((item) => (
              <DataRow
                key={item.id}
                avatar={String(item.name || 'V').slice(0, 2).toUpperCase()}
                title={item.subject || `Inquiry from ${item.name || 'Visitor'}`}
                subtitle={item.message}
                meta={`${item.name || 'Visitor'} · ${item.email || ''} · ${item.createdAt ? new Date(item.createdAt).toLocaleString() : ''}`}
                badge={<Badge variant="outline">Inquiry</Badge>}
                actions={
                  <>
                    <Button size="sm" variant="outline" asChild>
                      <a href={`mailto:${item.email || ''}?subject=${encodeURIComponent(`Re: ${item.subject || 'Your inquiry'}`)}`}>Reply</a>
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(item.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                }
              />
            ))}
          </DataList>
        )}
      </SectionCard>

      <Modal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        title="Contact form settings"
        description="Notification inbox and confirmation copy. Page headings, text, and images are edited in Edit Website."
        footer={<><Button variant="outline" onClick={() => setSettingsOpen(false)}>Cancel</Button><Button disabled={busy} onClick={saveSettings}>Save settings</Button></>}
      >
        <Field label="Notification email"><TextInput value={draft.recipientEmail} onChange={(event) => setDraft({ ...draft, recipientEmail: event.target.value })} /></Field>
        <Field label="Submit button label"><TextInput value={draft.submitButtonLabel} onChange={(event) => setDraft({ ...draft, submitButtonLabel: event.target.value })} /></Field>
        <Field label="Confirmation message"><TextInput value={draft.successMessage} onChange={(event) => setDraft({ ...draft, successMessage: event.target.value })} /></Field>
      </Modal>
    </div>
  );
}
