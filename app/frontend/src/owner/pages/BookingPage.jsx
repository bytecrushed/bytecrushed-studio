import React, { useMemo, useState } from 'react';
import { CalendarDays, Settings2, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader, SectionCard, DataList, DataRow, EmptyState, Field, TextInput, Modal } from '../components/ui.jsx';
import { useModuleData } from '../lib/useModuleData.js';
import { ownerApi } from '../lib/api.js';

const STATUSES = ['pending', 'confirmed', 'completed', 'cancelled'];

export function BookingPage() {
  const { data, loading, error, reload } = useModuleData('booking');
  const [slotsOpen, setSlotsOpen] = useState(false);
  const [slots, setSlots] = useState([]);
  const [newSlot, setNewSlot] = useState('11:00');
  const [busy, setBusy] = useState(false);
  const bookings = data?.bookings || [];
  const settings = data?.settings || {};

  const sorted = useMemo(() => [...bookings].sort((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)), [bookings]);

  const setStatus = async (booking, status) => {
    try {
      await ownerApi.module.post('booking', { id: booking.id, status }, '/status');
      await reload();
    } catch (err) { window.alert(err.message); }
  };

  const remove = async (booking) => {
    if (!window.confirm('Delete this booking?')) return;
    try {
      await ownerApi.module.del('booking', `/${encodeURIComponent(booking.id)}`);
      await reload();
    } catch (err) { window.alert(err.message); }
  };

  const openSlots = () => {
    setSlots(Array.isArray(settings.timeSlots) ? [...settings.timeSlots].sort() : []);
    setSlotsOpen(true);
  };

  const saveSlots = async () => {
    setBusy(true);
    try {
      await ownerApi.module.post('booking', { timeSlots: slots });
      setSlotsOpen(false);
      await reload();
    } catch (err) { window.alert(err.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Review appointments and manage the time slots customers can book."
        actions={<Button variant="outline" onClick={openSlots}><Settings2 className="h-4 w-4" /> Availability</Button>}
      />
      {error ? <div className="rounded-md bg-destructive/10 px-3 py-2 text-xs text-destructive">{error}</div> : null}

      <SectionCard title={`${bookings.length} booking${bookings.length === 1 ? '' : 's'}`} description="Pending bookings need confirmation.">
        {loading ? <p className="text-sm text-muted-foreground">Loading bookings...</p> : sorted.length === 0 ? (
          <EmptyState title="No bookings yet" description="Bookings made on the public site will appear here." />
        ) : (
          <DataList>
            {sorted.map((booking) => (
              <DataRow
                key={booking.id}
                avatar={String(booking.name || 'B').slice(0, 2).toUpperCase()}
                title={`${booking.name || 'Customer'} · ${booking.serviceName || booking.serviceId || 'Service'}`}
                subtitle={`${booking.date || ''} at ${booking.time || ''} · ${booking.email || ''}`}
                meta={booking.notes || ''}
                badge={<Badge variant={booking.status === 'pending' ? 'destructive' : 'secondary'}>{booking.status || 'pending'}</Badge>}
                actions={
                  <>
                    <select
                      className="h-7 rounded-md border border-input bg-background px-2 text-xs"
                      value={booking.status || 'pending'}
                      onChange={(event) => setStatus(booking, event.target.value)}
                    >
                      {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
                    </select>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => remove(booking)}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                }
              />
            ))}
          </DataList>
        )}
      </SectionCard>

      <Modal
        open={slotsOpen}
        onOpenChange={setSlotsOpen}
        title="Availability"
        description="Daily time slots shown on the booking page."
        footer={<><Button variant="outline" onClick={() => setSlotsOpen(false)}>Cancel</Button><Button disabled={busy || slots.length === 0} onClick={saveSlots}>Save availability</Button></>}
      >
        <div className="flex flex-wrap gap-2">
          {slots.map((slot) => (
            <span key={slot} className="inline-flex items-center gap-1 rounded-md border bg-muted/30 px-2 py-1 text-xs font-mono">
              {slot}
              <button type="button" className="text-muted-foreground hover:text-destructive" onClick={() => setSlots(slots.filter((value) => value !== slot))}>×</button>
            </span>
          ))}
        </div>
        <div className="flex items-end gap-2">
          <Field label="Add slot"><TextInput type="time" value={newSlot} onChange={(event) => setNewSlot(event.target.value)} /></Field>
          <Button variant="outline" onClick={() => { if (newSlot && !slots.includes(newSlot)) setSlots([...slots, newSlot].sort()); }}>Add</Button>
        </div>
      </Modal>
    </div>
  );
}
