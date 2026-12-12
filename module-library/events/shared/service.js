export function getEventsData(ctx) {
  return ctx.readModuleData('events', { eyebrow: 'Calendar', heading: 'Events', description: '', events: [] });
}

export function upsertEvent(ctx, input) {
  const data = getEventsData(ctx);
  const events = [...(data.events || [])];
  const id = input.id || 'evt-' + Date.now();
  const idx = events.findIndex((e) => e.id === id);
  const existing = idx >= 0 ? events[idx] : {};

  const record = {
    id,
    title: String(input.title || 'Untitled Event').trim(),
    date: String(input.date || ''),
    time: String(input.time || ''),
    location: String(input.location || ''),
    capacity: Math.max(1, Number(input.capacity ?? existing.capacity ?? 20)),
    description: String(input.description || ''),
    eventImage: input.eventImage ?? existing.eventImage ?? { url: '', alt: '' },
    rsvps: existing.rsvps || []
  };

  if (idx >= 0) events[idx] = record;
  else events.push(record);

  ctx.writeModuleData('events', { ...data, events });
  return record;
}

export function deleteEvent(ctx, id) {
  const data = getEventsData(ctx);
  const events = (data.events || []).filter((e) => e.id !== id);
  ctx.writeModuleData('events', { ...data, events });
  return { deleted: id };
}

export function submitRsvp(ctx, { eventId, name, email, seats = 1 }) {
  const data = getEventsData(ctx);
  const ev = (data.events || []).find((e) => e.id === eventId);
  if (!ev) throw new Error('Event not found');
  if (!name || !email) throw new Error('Name and email are required');

  const reqSeats = Math.max(1, Number(seats || 1));
  const usedSeats = (ev.rsvps || []).reduce((sum, r) => sum + (r.seats || 1), 0);
  if (usedSeats + reqSeats > ev.capacity) {
    throw new Error('Not enough seats remaining for this event');
  }

  const rsvp = {
    id: 'rsvp-' + Date.now(),
    createdAt: new Date().toISOString(),
    name: String(name).trim(),
    email: String(email).trim(),
    seats: reqSeats
  };
  ev.rsvps = [rsvp, ...(ev.rsvps || [])];
  ctx.writeModuleData('events', data);
  return rsvp;
}
