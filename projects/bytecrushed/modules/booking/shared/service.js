export function getBookingData(ctx) {
  return ctx.readModuleData('booking', { settings: { timeSlots: [], services: [] }, bookings: [] });
}

export function saveBookingSettings(ctx, settings) {
  const data = getBookingData(ctx);
  data.settings = { ...data.settings, ...settings };
  return ctx.writeModuleData('booking', data);
}

export function getAvailableSlots(ctx, dateStr) {
  const data = getBookingData(ctx);
  const allSlots = data.settings?.timeSlots || [];
  const taken = new Set(
    (data.bookings || [])
      .filter((b) => b.date === dateStr && b.status !== 'cancelled')
      .map((b) => b.time)
  );
  return allSlots.map((time) => ({ time, available: !taken.has(time) }));
}

export function createBooking(ctx, payload) {
  const data = getBookingData(ctx);
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim();
  const date = String(payload.date || '').trim();
  const time = String(payload.time || '').trim();
  const serviceId = String(payload.serviceId || '').trim();

  if (!name || !email || !date || !time || !serviceId) {
    throw new Error('Name, email, service, date, and time are required');
  }

  const slots = getAvailableSlots(ctx, date);
  const match = slots.find((s) => s.time === time);
  if (!match || !match.available) {
    throw new Error(`Time slot ${time} on ${date} is no longer available`);
  }

  const service = (data.settings?.services || []).find((s) => s.id === serviceId);
  const booking = {
    id: 'bk-' + Date.now(),
    createdAt: new Date().toISOString(),
    status: 'pending',
    name,
    email,
    date,
    time,
    serviceId,
    serviceName: service?.name || serviceId,
    notes: String(payload.notes || '')
  };

  data.bookings = [booking, ...(data.bookings || [])];
  ctx.writeModuleData('booking', data);
  return booking;
}

export function updateBookingStatus(ctx, id, status) {
  const data = getBookingData(ctx);
  const target = (data.bookings || []).find((b) => b.id === id);
  if (!target) throw new Error('Booking not found');
  target.status = status;
  ctx.writeModuleData('booking', data);
  return target;
}

export function deleteBooking(ctx, id) {
  const data = getBookingData(ctx);
  data.bookings = (data.bookings || []).filter((b) => b.id !== id);
  ctx.writeModuleData('booking', data);
  return { deleted: id };
}
