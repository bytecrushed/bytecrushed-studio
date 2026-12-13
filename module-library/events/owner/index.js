import { deleteEvent, getEventsData, upsertEvent } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { events = [] } = getEventsData(ctx);

  return `
    <div class="op-kpi-grid" id="op-evt-kpis"></div>
    <div id="bc-events-list"></div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let events = ${JSON.stringify(events)};
        const listEl = document.getElementById('bc-events-list');

        window.bcMountTopbar({
          actionsHtml: '<button type="button" id="bc-new-evt-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>New Event</span></button>',
          mobileActionsHtml: '<button type="button" id="bc-new-evt-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Event</span></button>'
        });

        function reservedCount(ev) {
          return (ev.rsvps || []).reduce(function(s, r) { return s + Number(r.seats || 1); }, 0);
        }

        function render() {
          const totalSeats = events.reduce(function(s, e) { return s + Number(e.capacity || 0); }, 0);
          const totalRsvps = events.reduce(function(s, e) { return s + reservedCount(e); }, 0);
          document.getElementById('op-evt-kpis').innerHTML =
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Scheduled Events</span>' + window.bcIcon('events') + '</div><div class="op-kpi-val">' + events.length + '</div><div class="op-kpi-sub">Published listings</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Total RSVPs</span>' + window.bcIcon('login') + '</div><div class="op-kpi-val">' + totalRsvps + '</div><div class="op-kpi-sub">' + (totalSeats ? ('Across ' + totalSeats + ' capacity') : 'Guest reservations') + '</div></div>';

          if (!events.length) {
            listEl.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('events') + '</span><h3>No events scheduled</h3><p>Create upcoming events, workshops, or launches and track guest RSVPs.</p></div>';
            return;
          }

          listEl.innerHTML = '<div class="op-list">' + events.map(function(ev) {
            const seats = reservedCount(ev);
            const cap = Math.max(1, Number(ev.capacity || 30));
            const pct = Math.min(100, Math.round((seats / cap) * 100));
            const img = ev.eventImage && ev.eventImage.url;
            const full = seats >= cap;
            return '<div class="op-list-row" data-evid="' + esc(ev.id) + '">' +
              '<span class="op-avatar">' + (img ? '<img src="' + esc(window.bcAssetUrl(img)) + '" alt="" />' : window.bcIcon('events')) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(ev.title) + '</span></div>' +
                '<div class="op-row-sub">' + esc([ev.date, ev.time, ev.location].filter(Boolean).join(' · ')) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px; min-width:84px;">' +
                  '<span class="op-pill ' + (full ? 'op-pill-warning' : 'op-pill-brand') + ' op-mono">' + seats + ' / ' + Number(ev.capacity || 0) + '</span>' +
                  '<div style="width:74px; height:4px; border-radius:99px; background:var(--op-bg-muted); overflow:hidden;"><div style="width:' + pct + '%; height:100%; background:var(--op-brand);"></div></div>' +
                '</div>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openEventDrawer(ev) {
          const rsvps = (ev && Array.isArray(ev.rsvps)) ? ev.rsvps : [];
          const seats = ev ? reservedCount(ev) : 0;

          window.bcDrawer.open({
            size: 'lg',
            title: ev ? ev.title : 'New Event',
            subtitle: ev ? (seats + ' / ' + Number(ev.capacity || 0) + ' seats reserved') : 'Publish an event & collect RSVPs',
            html:
              (ev ? '<div class="op-filter-pills" style="margin-bottom:4px;">' +
                '<button type="button" class="op-filter-pill active" data-evtab="details">Event Details</button>' +
                '<button type="button" class="op-filter-pill" data-evtab="guests">Guest List (' + rsvps.length + ')</button>' +
              '</div>' : '') +
              '<div id="op-ev-pane-details" class="bc-form">' +
                window.bcRenderImageSlot({ id: 'op-ev-img', label: 'Event Banner Image', url: ev?.eventImage?.url || '' }) +
                '<label class="bc-label"><span>Event Title</span><input class="bc-input" id="op-ev-title" value="' + esc(ev?.title || '') + '" required /></label>' +
                '<div class="op-grid-3">' +
                  '<label class="bc-label"><span>Date</span><input type="date" class="bc-input" id="op-ev-date" value="' + esc(ev?.date || '') + '" required /></label>' +
                  '<label class="bc-label"><span>Time</span><input class="bc-input" id="op-ev-time" value="' + esc(ev?.time || '') + '" placeholder="18:30" /></label>' +
                  '<label class="bc-label"><span>Capacity</span><input type="number" min="1" class="bc-input" id="op-ev-cap" value="' + Number(ev?.capacity || 30) + '" /></label>' +
                '</div>' +
                '<label class="bc-label"><span>Location / Venue</span><input class="bc-input" id="op-ev-loc" value="' + esc(ev?.location || '') + '" placeholder="Venue address or Online" /></label>' +
                '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="3" id="op-ev-desc">' + esc(ev?.description || '') + '</textarea></label>' +
              '</div>' +
              '<div id="op-ev-pane-guests" style="display:none;">' +
                (!rsvps.length
                  ? '<div class="op-surface op-empty" style="margin:0;"><h3>No RSVPs yet</h3><p>Guests who reserve seats on your Events page will be listed here.</p></div>'
                  : '<div style="display:flex; justify-content:flex-end; margin-bottom:8px;"><button type="button" class="bc-btn bc-btn-outline bc-btn-sm" id="op-ev-csv">Export Guest List CSV</button></div>' +
                    '<div class="op-list">' + rsvps.map(function(g) {
                      return '<div class="op-list-row" style="cursor:default;">' +
                        '<div class="op-row-main">' +
                          '<div class="op-row-title"><span>' + esc(g.name || 'Guest') + '</span></div>' +
                          '<div class="op-row-sub">' + esc(g.email || '') + '</div>' +
                        '</div>' +
                        '<span class="op-pill op-pill-brand op-mono">' + Number(g.seats || 1) + ' seat' + (Number(g.seats || 1) === 1 ? '' : 's') + '</span>' +
                      '</div>';
                    }).join('') + '</div>') +
              '</div>',
            footerHtml:
              (ev ? '<button type="button" class="bc-btn bc-btn-danger" id="op-ev-del" style="margin-right:auto;">Delete</button>' : '') +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-ev-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-ev-save">' + (ev ? 'Save Event' : 'Create Event') + '</button>',
            onMount: function(body, foot) {
              body.querySelectorAll('[data-evtab]').forEach(function(tabBtn) {
                tabBtn.addEventListener('click', function() {
                  const t = tabBtn.getAttribute('data-evtab');
                  body.querySelectorAll('[data-evtab]').forEach(function(b) { b.classList.toggle('active', b === tabBtn); });
                  body.querySelector('#op-ev-pane-details').style.display = t === 'guests' ? 'none' : '';
                  body.querySelector('#op-ev-pane-guests').style.display = t === 'guests' ? '' : 'none';
                });
              });
              body.querySelector('#op-ev-csv')?.addEventListener('click', function() {
                const rows = [['Name', 'Email', 'Seats', 'Created']];
                rsvps.forEach(function(g) { rows.push([g.name, g.email, g.seats || 1, g.createdAt || '']); });
                const csv = rows.map(function(r) { return r.map(function(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(','); }).join('\\n');
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                a.download = (ev.title || 'event') + '-guests.csv';
                a.click();
              });
              foot.querySelector('#op-ev-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-ev-del')?.addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Delete Event?', message: 'Delete "' + ev.title + '" and its RSVP list?', confirmText: 'Delete Event', danger: true });
                if (!ok) return;
                await window.bcOwnerFetch('/api/owner/events/' + encodeURIComponent(ev.id), 'DELETE');
                events = events.filter(function(x) { return x.id !== ev.id; });
                render();
                window.bcDrawer.close();
                window.bcToast('Event deleted');
              });
              foot.querySelector('#op-ev-save').addEventListener('click', async function() {
                const title = body.querySelector('#op-ev-title').value.trim();
                const date = body.querySelector('#op-ev-date').value;
                if (!title || !date) { window.bcToast.error('Title and date are required'); return; }
                try {
                  const res = await window.bcOwnerFetch('/api/owner/events', 'POST', {
                    id: ev ? ev.id : undefined,
                    title: title,
                    date: date,
                    time: body.querySelector('#op-ev-time').value.trim(),
                    capacity: Number(body.querySelector('#op-ev-cap').value || 30),
                    location: body.querySelector('#op-ev-loc').value.trim(),
                    description: body.querySelector('#op-ev-desc').value.trim(),
                    eventImage: { url: body.querySelector('#op-ev-img').value }
                  });
                  const saved = res.data || res;
                  const idx = events.findIndex(function(x) { return x.id === saved.id; });
                  if (idx >= 0) events[idx] = saved;
                  else events.push(saved);
                  render();
                  window.bcDrawer.close();
                  window.bcToast(ev ? 'Event updated' : 'Event created');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        document.getElementById('bc-new-evt-btn')?.addEventListener('click', function() { openEventDrawer(null); });
        document.getElementById('bc-new-evt-mob')?.addEventListener('click', function() { openEventDrawer(null); });
        listEl.addEventListener('click', function(e) {
          const row = e.target.closest('[data-evid]');
          if (!row) return;
          openEventDrawer(events.find(function(x) { return x.id === row.getAttribute('data-evid'); }));
        });

        render();
      });
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getEventsData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: upsertEvent(ctx, body) };
  if (req.method === 'DELETE' && parts[3]) return { ok: true, data: deleteEvent(ctx, parts[3]) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
