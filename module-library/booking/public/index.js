import { createBooking, getAvailableSlots, getBookingData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/book';
}

export function render({ ctx }) {
  const { settings = {} } = getBookingData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('booking');
  const slotDef = ctx.getModule('booking')?.manifest?.imageSlots?.bookingImage || { aspectRatio: '16 / 10', label: 'Booking Image' };
  const today = new Date().toISOString().slice(0, 10);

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
  if (layout === 'step-card') {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container" style="max-width:760px;">
          <div style="text-align:center; margin-bottom:2.5rem;">
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead" style="margin:0 auto;">${esc(settings.description || '')}</p>
          </div>
          ${formHtml}
        </div>
      </section>`;
  } else if (layout === 'minimal-book') {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container" style="max-width:680px;">
          ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
          <h1 class="bc-h1">${esc(settings.heading)}</h1>
          <p class="bc-lead">${esc(settings.description || '')}</p>
          ${formHtml}
        </div>
      </section>`;
  } else {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container bc-split" style="align-items:start;">
          <div>
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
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
