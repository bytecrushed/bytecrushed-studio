import { deleteBooking, getBookingData, saveBookingSettings, updateBookingStatus } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const { settings = {} } = getBookingData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Booking Page Text &amp; Availability</h1>
      <p class="bc-muted">Edit booking page copy, available time slots, and the booking image. Incoming bookings are managed on the Booking feature page.</p>
    </div>

    <div class="bc-panel">
      <form id="bc-booking-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(settings.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description || '')}</textarea></label>
        <label class="bc-label"><span>Available Daily Time Slots (comma-separated, e.g. 09:00, 10:30, 14:00)</span>
          <input type="text" name="timeSlots" class="bc-input" value="${esc((settings.timeSlots || []).join(', '))}" />
        </label>

        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Booking Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-bk-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-bk-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-bk-url" class="bc-input" placeholder="Image URL or upload" value="${esc(settings.bookingImage?.url || '')}" />
            <input type="text" id="bc-bk-alt" class="bc-input" placeholder="Alt text" value="${esc(settings.bookingImage?.alt || '')}" />
          </div>
        </div>

        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
          <span id="bc-bk-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        const imgUrl = document.getElementById('bc-bk-url');
        const imgAlt = document.getElementById('bc-bk-alt');

        document.getElementById('bc-bk-upload').addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => { imgUrl.value = r.result; };
          r.readAsDataURL(f);
        });
        document.getElementById('bc-bk-clear').addEventListener('click', () => { imgUrl.value = ''; imgAlt.value = ''; });

        document.getElementById('bc-booking-settings-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const timeSlots = String(fd.get('timeSlots') || '').split(',').map((s) => s.trim()).filter(Boolean);
          await window.bcOwnerFetch('/api/owner/booking', 'POST', {
            eyebrow: fd.get('eyebrow'),
            heading: fd.get('heading'),
            description: fd.get('description'),
            timeSlots,
            bookingImage: { url: imgUrl.value, alt: imgAlt.value }
          });
          document.getElementById('bc-bk-status').textContent = 'Saved!';
        });
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  const { settings = {}, bookings = [] } = getBookingData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Appointments & Booking</h1>
      <p class="bc-muted">Manage incoming client bookings. Page text, availability, and image are managed in <a href="/manage/edit" class="bc-link">Edit Website</a>.</p>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Bookings (${bookings.length})</h2>
      <div id="bc-bookings-list"></div>
    </div>

    <script>
      (function() {
        let bookings = ${JSON.stringify(bookings)};
        const listEl = document.getElementById('bc-bookings-list');

        function renderBookings() {
          if (!bookings.length) {
            listEl.innerHTML = '<p class="bc-muted">No bookings yet.</p>';
            return;
          }
          listEl.innerHTML = '';
          bookings.forEach((b) => {
            const row = document.createElement('div');
            row.style.cssText = 'border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:1rem; margin-bottom:0.75rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;';
            row.innerHTML = \`
              <div>
                <div><strong>\${b.name}</strong> &lt;\${b.email}&gt; <span class="bc-badge">\${b.status}</span></div>
                <div class="bc-muted" style="font-size:0.85rem;">\${b.serviceName} • \${b.date} at \${b.time}</div>
              </div>
              <div class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-primary" data-status="confirmed" data-id="\${b.id}">Confirm</button>
                <button type="button" class="bc-btn bc-btn-outline" data-status="cancelled" data-id="\${b.id}">Cancel</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${b.id}">Delete</button>
              </div>
            \`;
            listEl.appendChild(row);
          });
        }

        listEl.addEventListener('click', async (e) => {
          const id = e.target.dataset.id;
          const status = e.target.dataset.status;
          if (id && status) {
            const res = await window.bcOwnerFetch('/api/owner/booking/status', 'POST', { id, status });
            const idx = bookings.findIndex((b) => b.id === id);
            if (idx >= 0) bookings[idx] = res.data;
            renderBookings();
          }
          const delId = e.target.dataset.del;
          if (delId) {
            await window.bcOwnerFetch('/api/owner/booking/' + encodeURIComponent(delId), 'DELETE');
            bookings = bookings.filter((b) => b.id !== delId);
            renderBookings();
          }
        });

        renderBookings();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getBookingData(ctx);
  if (req.method === 'POST' && parts[3] === 'status') {
    return { ok: true, data: updateBookingStatus(ctx, body.id, body.status) };
  }
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: saveBookingSettings(ctx, body) };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deleteBooking(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
