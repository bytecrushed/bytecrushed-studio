import { createBooking, getAvailableSlots, getBookingData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/book';
}

export function render({ ctx }) {
  const { settings = {} } = getBookingData(ctx);
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : {};
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('booking');
  const slotDef = ctx.getModule('booking')?.manifest?.imageSlots?.bookingImage || { aspectRatio: '16 / 10', label: 'Booking Image' };
  const today = new Date().toISOString().slice(0, 10);

  const bizInfoHtml =
    biz.openingHours || biz.address || biz.contactPhone
      ? `<div style="display:grid; gap:0.65rem; margin:1.25rem 0 1.5rem; padding:1rem; border:1px solid hsl(var(--border)); border-radius:var(--radius, 0.5rem); background:hsl(var(--muted)/0.25);">
          ${biz.openingHours ? `<div><span class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.1rem;">Opening Hours</span><div style="font-weight:500;">${esc(biz.openingHours)}</div></div>` : ''}
          ${biz.address ? `<div><span class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.1rem;">Location</span><div class="bc-muted">${esc(biz.address)}</div></div>` : ''}
          ${biz.contactPhone ? `<div><span class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.1rem;">Phone</span><div class="bc-muted">${esc(biz.contactPhone)}</div></div>` : ''}
        </div>`
      : '';

  const serviceOptions = (settings.services || [])
    .map((s) => `<option value="${esc(s.id)}">${esc(s.name)} (${esc(s.duration)} • ${esc(s.price)})</option>`)
    .join('');

  const formHtml = `
    <div class="bc-card">
      <form id="bc-booking-form">
        <label class="bc-label">
          <span>Appointment Type *</span>
          <select name="serviceId" class="bc-select" required>${serviceOptions}</select>
        </label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label">
            <span>Date *</span>
            <input type="date" name="date" id="bc-book-date" class="bc-input" min="${today}" value="${today}" required />
          </label>
          <label class="bc-label">
            <span>Available Time *</span>
            <select name="time" id="bc-book-time" class="bc-select" required></select>
          </label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
          <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required /></label>
        </div>
        <label class="bc-label"><span>Notes (optional)</span><textarea name="notes" rows="2" class="bc-textarea"></textarea></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Confirm Booking</button>
        <div id="bc-book-result" style="margin-top:1rem; font-size:0.9rem;"></div>
      </form>
    </div>`;

  const imgSlot = ctx.renderImageSlot(settings.bookingImage, slotDef);

  let bodyHtml = '';
  if (layout === 'centered-card' || layout === 'booking-centered') {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container" style="max-width:760px;">
          <div style="text-align:center; margin-bottom:2.5rem;">
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead" style="margin:0 auto;">${esc(settings.description || '')}</p>
          </div>
          ${formHtml}
        </div>
      </section>`;
  } else if (layout === 'minimal-inline' || layout === 'booking-minimal') {
    bodyHtml = `
      <section class="bc-section bc-layout-booking-${layout}">
        <div class="bc-container" style="max-width:680px;">
          <h1 class="bc-h1">${esc(settings.heading)}</h1>
          <p class="bc-lead">${esc(settings.description || '')}</p>
          ${formHtml}
        </div>
      </section>`;
  } else if (layout === 'booking-steps') {
    bodyHtml = `
      <section class="bc-section bc-booking-steps" data-bc-source="hyperui:application/steps/1">
        <div class="bc-container" style="max-width:760px;">
          <div style="text-align:center; margin-bottom:2rem;">
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead" style="margin:0 auto;">${esc(settings.description || '')}</p>
          </div>
          <ol class="bc-booking-stepbar">
            <li class="is-current"><span>1</span>Choose service</li>
            <li><span>2</span>Pick a time</li>
            <li><span>3</span>Your details</li>
          </ol>
          ${formHtml}
        </div>
      </section>`;
  } else if (layout === 'booking-form') {
    bodyHtml = `
      <section class="bc-section bc-booking-form" data-bc-source="hyperui:application/form-layouts/1">
        <div class="bc-container bc-booking-form-grid">
          <div class="bc-booking-form-copy">
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${bizInfoHtml}
            ${imgSlot}
          </div>
          <div class="bc-booking-form-card">${formHtml}</div>
        </div>
      </section>`;
  } else {
    bodyHtml = `
      <section class="bc-section bc-layout-booking-${layout}">
        <div class="bc-container bc-split" style="align-items:start;">
          <div>
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${bizInfoHtml}
            ${imgSlot}
          </div>
          <div>${formHtml}</div>
        </div>
      </section>`;
  }

  return {
    title: 'Book an Appointment',
    html: `
      ${bodyHtml}
      <script>
        (function() {
          const dateEl = document.getElementById('bc-book-date');
          const timeEl = document.getElementById('bc-book-time');
          const resultEl = document.getElementById('bc-book-result');

          async function loadSlots() {
            const res = await fetch('/api/public/booking/slots?date=' + encodeURIComponent(dateEl.value));
            const data = await res.json();
            timeEl.innerHTML = '';
            const avail = (data.slots || []).filter((s) => s.available);
            if (!avail.length) {
              timeEl.innerHTML = '<option value="">No slots available</option>';
              return;
            }
            avail.forEach((s) => {
              const opt = document.createElement('option');
              opt.value = s.time;
              opt.textContent = s.time;
              timeEl.appendChild(opt);
            });
          }

          dateEl.addEventListener('change', loadSlots);
          loadSlots();

          document.getElementById('bc-booking-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              const res = await fetch('/api/public/booking/book', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.fromEntries(fd.entries()))
              });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || 'Booking failed');
              resultEl.textContent = 'Booking requested! Reference: ' + data.booking.id;
              resultEl.style.color = 'hsl(var(--primary))';
              e.target.reset();
              dateEl.value = '${today}';
              loadSlots();
            } catch (err) {
              resultEl.textContent = err.message;
              resultEl.style.color = 'hsl(var(--destructive))';
            }
          });
        })();
      </script>
    `
  };
}

export function handleApi({ req, pathname, parts, body, ctx }) {
  if (req.method === 'GET' && parts[3] === 'slots') {
    const url = new URL(req.url, 'http://localhost');
    const date = url.searchParams.get('date') || new Date().toISOString().slice(0, 10);
    return { slots: getAvailableSlots(ctx, date) };
  }
  if (req.method === 'POST' && parts[3] === 'book') {
    try {
      const booking = createBooking(ctx, body);
      return { status: 201, data: { ok: true, booking } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}
