import { deleteBooking, getBookingData, saveBookingSettings, updateBookingStatus } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  return renderOwnerPage({ ctx });
}

export function renderOwnerPage({ ctx }) {
  const { settings = {}, bookings = [] } = getBookingData(ctx);

  return `
    <div class="op-kpi-grid" id="op-bk-kpis"></div>

    <div class="op-toolbar">
      <div class="op-toolbar-left">
        <div class="op-filter-pills" id="op-bk-filters">
          <button type="button" class="op-filter-pill active" data-bfilter="">All</button>
          <button type="button" class="op-filter-pill" data-bfilter="pending">Pending</button>
          <button type="button" class="op-filter-pill" data-bfilter="confirmed">Confirmed</button>
          <button type="button" class="op-filter-pill" data-bfilter="cancelled">Cancelled</button>
        </div>
      </div>
      <div class="op-toolbar-right">
        <div class="op-search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="op-bk-search" class="bc-input" placeholder="Search client or service..." />
        </div>
      </div>
    </div>

    <div id="bc-bookings-list"></div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let bookings = ${JSON.stringify(bookings)};
        let settings = ${JSON.stringify(settings)};
        let statusFilter = '';
        const listEl = document.getElementById('bc-bookings-list');

        window.bcMountTopbar({
          actionsHtml: '<button type="button" id="op-bk-avail-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('settings') + '<span>Availability &amp; Page</span></button>',
          mobileActionsHtml: '<button type="button" id="op-bk-avail-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('settings') + '<span>Hours</span></button>'
        });

        function tone(s) {
          if (s === 'confirmed') return 'op-pill-success';
          if (s === 'cancelled') return 'op-pill-danger';
          return 'op-pill-warning';
        }

        function renderKpis() {
          const pending = bookings.filter(function(b) { return !b.status || b.status === 'pending'; }).length;
          const confirmed = bookings.filter(function(b) { return b.status === 'confirmed'; }).length;
          const slotCount = (settings.timeSlots || []).length;
          document.getElementById('op-bk-kpis').innerHTML =
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Awaiting Action</span>' + window.bcIcon('booking') + '</div><div class="op-kpi-val">' + pending + '</div><div class="op-kpi-sub">' + (pending ? 'Tap to confirm' : 'Inbox clear') + '</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Confirmed</span>' + window.bcIcon('check') + '</div><div class="op-kpi-val">' + confirmed + '</div><div class="op-kpi-sub">Scheduled appointments</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Total Bookings</span>' + window.bcIcon('inbox') + '</div><div class="op-kpi-val">' + bookings.length + '</div><div class="op-kpi-sub">All time</div></div>' +
            '<div class="op-kpi-card"><div class="op-kpi-top"><span>Daily Slots</span>' + window.bcIcon('settings') + '</div><div class="op-kpi-val">' + slotCount + '</div><div class="op-kpi-sub">Bookable times/day</div></div>';
        }

        function renderList() {
          renderKpis();
          const q = String(document.getElementById('op-bk-search').value || '').trim().toLowerCase();
          const filtered = bookings.filter(function(b) {
            const st = b.status || 'pending';
            if (statusFilter && st !== statusFilter) return false;
            if (!q) return true;
            return [b.name, b.email, b.serviceName, b.date, b.time].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            listEl.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('booking') + '</span><h3>No appointments in this view</h3><p>Client bookings scheduled on your website appear here automatically.</p></div>';
            return;
          }
          listEl.innerHTML = '<div class="op-list">' + filtered.map(function(b) {
            const st = b.status || 'pending';
            return '<div class="op-list-row" data-bid="' + esc(b.id) + '">' +
              '<span class="op-avatar">' + window.bcIcon('booking') + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(b.name || 'Client') + '</span><span class="bc-muted" style="font-weight:400; font-size:12px;">' + esc(b.serviceName || 'Appointment') + '</span></div>' +
                '<div class="op-row-sub op-mono">' + esc((b.date || '—') + (b.time ? ' · ' + b.time : '')) + ' · ' + esc(b.email || '') + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                (st === 'pending' ? '<button type="button" class="bc-btn bc-btn-primary bc-btn-sm" data-quick-confirm="' + esc(b.id) + '">Confirm</button>' : '') +
                '<span class="op-pill ' + tone(st) + '">' + esc(st.charAt(0).toUpperCase() + st.slice(1)) + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        async function setBookingStatus(id, status) {
          try {
            const res = await window.bcOwnerFetch('/api/owner/booking/status', 'POST', { id: id, status: status });
            const idx = bookings.findIndex(function(b) { return b.id === id; });
            if (idx >= 0) bookings[idx] = res.data || res;
            renderList();
            window.bcToast('Booking ' + status);
          } catch (err) { window.bcToast.error(err.message); }
        }

        function openBookingDetail(b) {
          if (!b) return;
          const st = b.status || 'pending';
          window.bcDrawer.open({
            title: b.name || 'Appointment',
            subtitle: (b.serviceName || 'Booking') + ' · ' + (b.date || '') + ' ' + (b.time || ''),
            html:
              '<div class="op-surface" style="margin:0; padding:14px; display:flex; flex-direction:column; gap:8px;">' +
                '<div style="display:flex; justify-content:space-between; align-items:center;"><strong>Status</strong><span class="op-pill ' + tone(st) + '">' + esc(st.toUpperCase()) + '</span></div>' +
                '<div style="display:flex; justify-content:space-between;"><span>Date &amp; Time</span><strong class="op-mono">' + esc((b.date || '') + ' ' + (b.time || '')) + '</strong></div>' +
                '<div style="display:flex; justify-content:space-between;"><span>Service</span><strong>' + esc(b.serviceName || 'General') + '</strong></div>' +
                '<div style="display:flex; justify-content:space-between;"><span>Client Email</span><a class="bc-link" href="mailto:' + esc(b.email || '') + '">' + esc(b.email || '—') + '</a></div>' +
                (b.phone ? '<div style="display:flex; justify-content:space-between;"><span>Phone</span><span>' + esc(b.phone) + '</span></div>' : '') +
                (b.notes ? '<div style="padding-top:8px; border-top:1px solid var(--op-border);"><div class="bc-muted" style="font-size:11.5px; margin-bottom:3px;">Client Notes</div><div style="white-space:pre-wrap;">' + esc(b.notes) + '</div></div>' : '') +
              '</div>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-danger" id="op-bd-del" style="margin-right:auto;">Delete</button>' +
              (st !== 'cancelled' ? '<button type="button" class="bc-btn bc-btn-outline" id="op-bd-cancel">Cancel Booking</button>' : '') +
              (st !== 'confirmed' ? '<button type="button" class="bc-btn bc-btn-primary" id="op-bd-confirm">Confirm Booking</button>' : ''),
            onMount: function(body, foot) {
              foot.querySelector('#op-bd-confirm')?.addEventListener('click', async function() {
                await setBookingStatus(b.id, 'confirmed');
                window.bcDrawer.close();
              });
              foot.querySelector('#op-bd-cancel')?.addEventListener('click', async function() {
                await setBookingStatus(b.id, 'cancelled');
                window.bcDrawer.close();
              });
              foot.querySelector('#op-bd-del').addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Delete Booking?', message: 'Remove this booking record permanently?', confirmText: 'Delete', danger: true });
                if (!ok) return;
                await window.bcOwnerFetch('/api/owner/booking/' + encodeURIComponent(b.id), 'DELETE');
                bookings = bookings.filter(function(x) { return x.id !== b.id; });
                renderList();
                window.bcDrawer.close();
                window.bcToast('Booking deleted');
              });
            }
          });
        }

        function openAvailabilityDrawer() {
          let slots = Array.isArray(settings.timeSlots) ? settings.timeSlots.slice() : ['09:00', '10:30', '14:00', '16:00'];
          window.bcDrawer.open({
            title: 'Availability & Booking Page',
            subtitle: 'Configure daily bookable time slots and page visuals',
            html:
              '<div>' +
                '<div style="font-size:12.5px; font-weight:600; color:var(--op-fg-secondary); margin-bottom:6px;">Daily Time Slots</div>' +
                '<div id="op-slot-chips" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:8px;"></div>' +
                '<div style="display:flex; gap:6px;">' +
                  '<input type="time" id="op-new-slot" class="bc-input" value="11:00" style="max-width:140px;" />' +
                  '<button type="button" id="op-add-slot" class="bc-btn bc-btn-outline">+ Add Slot</button>' +
                '</div>' +
              '</div>' +
              '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" id="op-bks-eyebrow" value="' + esc(settings.eyebrow || '') + '" /></label>' +
              '<label class="bc-label"><span>Page Heading</span><input class="bc-input" id="op-bks-heading" value="' + esc(settings.heading || '') + '" /></label>' +
              '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" id="op-bks-desc">' + esc(settings.description || '') + '</textarea></label>' +
              window.bcRenderImageSlot({ id: 'op-bks-img', label: 'Booking Page Image', url: settings.bookingImage?.url || '' }),
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-bks-close">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-bks-save">Save Availability</button>',
            onMount: function(body, foot) {
              const chipsEl = body.querySelector('#op-slot-chips');
              function drawChips() {
                slots.sort();
                chipsEl.innerHTML = slots.length ? slots.map(function(t, idx) {
                  return '<span class="op-pill op-pill-brand op-mono" style="height:28px; padding:0 10px; gap:6px;">' + esc(t) + '<button type="button" data-rm-slot="' + idx + '" style="border:0; background:none; color:inherit; cursor:pointer; font-weight:700; padding:0;">×</button></span>';
                }).join('') : '<span class="bc-muted" style="font-size:12px;">No time slots added.</span>';
              }
              drawChips();
              chipsEl.addEventListener('click', function(e) {
                const btn = e.target.closest('[data-rm-slot]');
                if (!btn) return;
                slots.splice(Number(btn.getAttribute('data-rm-slot')), 1);
                drawChips();
              });
              body.querySelector('#op-add-slot').addEventListener('click', function() {
                const val = body.querySelector('#op-new-slot').value;
                if (val && !slots.includes(val)) { slots.push(val); drawChips(); }
              });
              foot.querySelector('#op-bks-close').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-bks-save').addEventListener('click', async function() {
                const next = {
                  eyebrow: body.querySelector('#op-bks-eyebrow').value,
                  heading: body.querySelector('#op-bks-heading').value,
                  description: body.querySelector('#op-bks-desc').value,
                  timeSlots: slots,
                  bookingImage: { url: body.querySelector('#op-bks-img').value }
                };
                try {
                  await window.bcOwnerFetch('/api/owner/booking', 'POST', next);
                  settings = Object.assign({}, settings, next);
                  renderKpis();
                  window.bcDrawer.close();
                  window.bcToast('Availability saved');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        document.getElementById('op-bk-avail-btn')?.addEventListener('click', openAvailabilityDrawer);
        document.getElementById('op-bk-avail-mob')?.addEventListener('click', openAvailabilityDrawer);
        document.getElementById('op-bk-search').addEventListener('input', renderList);
        document.getElementById('op-bk-filters').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-bfilter]');
          if (!btn) return;
          statusFilter = btn.getAttribute('data-bfilter');
          document.querySelectorAll('[data-bfilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderList();
        });
        listEl.addEventListener('click', function(e) {
          const quick = e.target.closest('[data-quick-confirm]');
          if (quick) {
            e.stopPropagation();
            setBookingStatus(quick.getAttribute('data-quick-confirm'), 'confirmed');
            return;
          }
          const row = e.target.closest('[data-bid]');
          if (!row) return;
          openBookingDetail(bookings.find(function(b) { return b.id === row.getAttribute('data-bid'); }));
        });

        renderList();
      });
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
