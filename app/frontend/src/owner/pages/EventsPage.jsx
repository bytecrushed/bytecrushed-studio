import React, { useMemo, useState } from 'react';
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, TextArea, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

const EMPTY_EVENT = { id: '', title: '', date: '', time: '', location: '', capacity: 20, description: '' };

export function EventsPage() {
  const { data, loading, error, reload } = useModuleData('events');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_EVENT);
  const [busy, setBusy] = useState(false);
  const events = data?.events || [];
  const sorted = useMemo(() => [...events].sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)), [events]);

  const save = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('events', draft);
      setOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  const remove = async (event) => {
    if (!window.confirm(`Delete “${event.title}”?`)) return;
    try { await ownerApi.module.del('events', `/${encodeURIComponent(event.id)}`); await reload(); }
    catch (err) { window.alert(err.message); }
  };

  const openNew = () => { setDraft({ ...EMPTY_EVENT }); setOpen(true); };
  const openEdit = (event) => { setDraft({ ...EMPTY_EVENT, ...event }); setOpen(true); };

  return (
    <div className="space-y-6">
      <PageHeader title="Events" description="Create events and track RSVPs. Page copy and imagery are edited in Edit Website." actions={<Button onClick={openNew}><Plus className="h-4 w-4" /> New event</Button>} />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}
      <SectionCard title={`${events.length} event${events.length === 1 ? '' : 's'}`} description="Upcoming and past events.">
        {loading ? <p className="text-sm text-muted-foreground">Loading events...</p> : sorted.length === 0 ? <EmptyState title="No events yet" action={<Button onClick={openNew}><CalendarDays className="h-4 w-4" /> New event</Button>} /> : (
          <DataList>
            {sorted.map((event) => {
              const seats = (event.rsvps || []).reduce((sum, rsvp) => sum + Number(rsvp.seats || 1), 0);
              return (
                <DataRow
                  key={event.id}
                  title={event.title}
                  subtitle={`${event.date || ''} ${event.time || ''} · ${event.location || 'Location TBC'}`}
                  meta={event.description}
                  badge={<Badge variant="secondary">{seats}/{event.capacity || 0} seats</Badge>}
                  actions={<><Button size="sm" variant="outline" onClick={() => openEdit(event)}><Pencil className="h-3.5 w-3.5" /> Edit</Button><Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(event)}><Trash2 className="h-3.5 w-3.5" /></Button></>}
                />
              );
            })}
          </DataList>
        )}
      </SectionCard>
      <Modal open={open} onOpenChange={setOpen} title={draft.id ? 'Edit event' : 'New event'} footer={<><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button disabled={busy || !draft.title.trim()} onClick={save}>Save event</Button></>}>
        <Field label="Title"><TextInput value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date"><TextInput type="date" value={draft.date} onChange={(event) => setDraft({ ...draft, date: event.target.value })} /></Field>
          <Field label="Time"><TextInput type="time" value={draft.time} onChange={(event) => setDraft({ ...draft, time: event.target.value })} /></Field>
          <Field label="Capacity"><TextInput type="number" value={draft.capacity} onChange={(event) => setDraft({ ...draft, capacity: Number(event.target.value) })} /></Field>
        </div>
        <Field label="Location"><TextInput value={draft.location} onChange={(event) => setDraft({ ...draft, location: event.target.value })} /></Field>
        <Field label="Description"><TextArea rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} /></Field>
      </Modal>
    </div>
  );
}
