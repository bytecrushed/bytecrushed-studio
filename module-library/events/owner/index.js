import { deleteEvent, getEventsData, upsertEvent } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { events = [] } = getEventsData(ctx);

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Events & RSVP</h1>
        <p class="bc-muted">Create events, set capacities, manage banner image slots, and view RSVPs.</p>
      </div>
      <button type="button" id="bc-new-evt-btn" class="bc-btn bc-btn-primary">+ New Event</button>
    </div>

    <div class="bc-panel">
      <table class="bc-table">
        <thead><tr><th>Event</th><th>Date & Time</th><th>Capacity</th><th>RSVPs</th><th>Actions</th></tr></thead>
        <tbody id="bc-evt-tbody"></tbody>
      </table>
    </div>

    <div class="bc-panel" id="bc-evt-editor" style="display:none;">
      <h2 style="margin-top:0;">Event Editor</h2>
      <form id="bc-evt-form" class="bc-form">
        <input type="hidden" name="id" />
        <div style="display:grid; grid-template-columns:2fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Title</span><input type="text" name="title" class="bc-input" required /></label>
          <label class="bc-label"><span>Date</span><input type="date" name="date" class="bc-input" required /></label>
          <label class="bc-label"><span>Time</span><input type="text" name="time" class="bc-input" placeholder="18:00" /></label>
          <label class="bc-label"><span>Capacity</span><input type="number" name="capacity" class="bc-input" value="30" required /></label>
        </div>
        <label class="bc-label"><span>Location</span><input type="text" name="location" class="bc-input" /></label>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea"></textarea></label>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Event Banner Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-eimg-upload" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-eimg-clear" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-eimg-url" class="bc-input" placeholder="Image URL or upload" />
            <input type="text" id="bc-eimg-alt" class="bc-input" placeholder="Alt text" />
          </div>
        </div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Event</button>
          <button type="button" id="bc-cancel-evt" class="bc-btn bc-btn-outline">Cancel</button>
          <span id="bc-evt-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        let events = ${JSON.stringify(events)};
        const tbody = document.getElementById('bc-evt-tbody');
        const editor = document.getElementById('bc-evt-editor');
        const form = document.getElementById('bc-evt-form');
        const imgUrl = document.getElementById('bc-eimg-url');
        const imgAlt = document.getElementById('bc-eimg-alt');

        document.getElementById('bc-eimg-upload').addEventListener('change', (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = new FileReader();
          r.onload = () => { imgUrl.value = r.result; };
          r.readAsDataURL(f);
        });
        document.getElementById('bc-eimg-clear').addEventListener('click', () => { imgUrl.value = ''; imgAlt.value = ''; });

        function renderTable() {
          tbody.innerHTML = events.map((ev) => {
            const seats = (ev.rsvps || []).reduce((s, r) => s + (r.seats || 1), 0);
            return \`
              <tr>
                <td><strong>\${ev.title}</strong></td>
                <td>\${ev.date} \${ev.time || ''}</td>
                <td>\${ev.capacity}</td>
                <td>\${seats} reserved</td>
                <td class="bc-row-actions">
                  <button type="button" class="bc-btn bc-btn-outline" data-edit="\${ev.id}">Edit</button>
                  <button type="button" class="bc-btn bc-btn-danger" data-del="\${ev.id}">Delete</button>
                </td>
              </tr>
            \`;
          }).join('');
        }

        document.getElementById('bc-new-evt-btn').addEventListener('click', () => {
          editor.style.display = 'block';
          form.reset();
          form.id.value = '';
          imgUrl.value = '';
          imgAlt.value = '';
        });
        document.getElementById('bc-cancel-evt').addEventListener('click', () => { editor.style.display = 'none'; });

        tbody.addEventListener('click', async (e) => {
          if (e.target.dataset.edit) {
            const ev = events.find((x) => x.id === e.target.dataset.edit);
            if (ev) {
              editor.style.display = 'block';
              form.id.value = ev.id;
              form.title.value = ev.title;
              form.date.value = ev.date;
              form.time.value = ev.time || '';
              form.capacity.value = ev.capacity;
              form.location.value = ev.location || '';
              form.description.value = ev.description || '';
              imgUrl.value = ev.eventImage?.url || '';
              imgAlt.value = ev.eventImage?.alt || '';
            }
          }
          if (e.target.dataset.del) {
            await window.bcOwnerFetch('/api/owner/events/' + encodeURIComponent(e.target.dataset.del), 'DELETE');
            events = events.filter((x) => x.id !== e.target.dataset.del);
            renderTable();
          }
        });

        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const res = await window.bcOwnerFetch('/api/owner/events', 'POST', {
            id: form.id.value || undefined,
            title: form.title.value,
            date: form.date.value,
            time: form.time.value,
            capacity: Number(form.capacity.value),
            location: form.location.value,
            description: form.description.value,
            eventImage: { url: imgUrl.value, alt: imgAlt.value }
          });
          const idx = events.findIndex((x) => x.id === res.data.id);
          if (idx >= 0) events[idx] = res.data;
          else events.push(res.data);
          renderTable();
          document.getElementById('bc-evt-status').textContent = 'Event saved!';
        });

        renderTable();
      })();
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getEventsData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: upsertEvent(ctx, body) };
  if (req.method === 'DELETE' && parts[3]) return { ok: true, data: deleteEvent(ctx, parts[3]) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
