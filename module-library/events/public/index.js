import { getEventsData, submitRsvp } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/events';
}

export function render({ ctx }) {
  const data = getEventsData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('events');
  const events = data.events || [];
  const imgDef = ctx.getModule('events')?.manifest?.imageSlots?.eventImage || { aspectRatio: '16 / 9', label: 'Event Image' };

  const remaining = (ev) => Math.max(0, ev.capacity - (ev.rsvps || []).reduce((s, r) => s + (r.seats || 1), 0));

  const renderCard = (ev) => {
    const left = remaining(ev);
    return `
      <article class="bc-card bc-card-interactive" style="padding:0; overflow:hidden; display:flex; flex-direction:column;">
        ${ctx.renderImageSlot(ev.eventImage, imgDef)}
        <div style="padding:1.5rem; display:flex; flex-direction:column; gap:0.5rem; flex:1;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span class="bc-badge">${esc(ev.date)} • ${esc(ev.time)}</span>
            <span class="bc-muted" style="font-size:0.8rem;">${left} seats left</span>
          </div>
          <h2 style="margin:0.15rem 0; font-size:1.2rem;">${esc(ev.title)}</h2>
          <div class="bc-muted" style="font-size:0.85rem;">${esc(ev.location)}</div>
          <p class="bc-muted" style="margin:0.25rem 0 0.75rem; font-size:0.92rem; flex:1;">${esc(ev.description)}</p>
          <button type="button" class="bc-btn bc-btn-primary" data-rsvp-id="${esc(ev.id)}" data-rsvp-title="${esc(ev.title)}" ${left <= 0 ? 'disabled' : ''}>
            ${left > 0 ? 'RSVP Now' : 'Full'}
          </button>
        </div>
      </article>`;
  };

  let listHtml = '';
  if (!events.length) {
    listHtml = '<p class="bc-muted">No upcoming events.</p>';
  } else if (layout === 'event-list' || layout === 'event-wall') {
    listHtml = `
      <div style="display:flex; flex-direction:column; gap:1rem;">
        ${events
          .map((ev) => {
            const left = remaining(ev);
            return `
              <div class="bc-card" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
                <div>
                  <span class="bc-badge">${esc(ev.date)} • ${esc(ev.time)}</span>
                  <h2 style="margin:0.35rem 0; font-size:1.2rem;">${esc(ev.title)}</h2>
                  <div class="bc-muted" style="font-size:0.875rem;">${esc(ev.location)} • ${left} seats remaining</div>
                </div>
                <button type="button" class="bc-btn bc-btn-primary" data-rsvp-id="${esc(ev.id)}" data-rsvp-title="${esc(ev.title)}" ${left <= 0 ? 'disabled' : ''}>RSVP</button>
              </div>`;
          })
          .join('')}
      </div>`;
  } else if (layout === 'event-timeline') {
    listHtml = `<div class="bc-event-timeline" data-bc-source="hyperui:application/timelines/1">${events
      .map((ev) => {
        const left = remaining(ev);
        return `<article class="bc-event-timeline-item">
          <div class="bc-event-timeline-date"><strong>${esc(ev.date)}</strong><span>${esc(ev.time)}</span></div>
          <div class="bc-event-timeline-body">
            <h2>${esc(ev.title)}</h2>
            <div class="bc-muted">${esc(ev.location)} • ${left} seats remaining</div>
            <p class="bc-muted">${esc(ev.description)}</p>
            <button type="button" class="bc-btn bc-btn-primary" data-rsvp-id="${esc(ev.id)}" data-rsvp-title="${esc(ev.title)}" ${left <= 0 ? 'disabled' : ''}>${left > 0 ? 'RSVP' : 'Full'}</button>
          </div>
        </article>`;
      })
      .join('')}</div>`;
  } else if (layout === 'event-cards') {
    listHtml = `<div class="bc-event-cards" data-bc-source="hyperui:marketing/cards/1">${events.map(renderCard).join('')}</div>`;
  } else {
    listHtml = `<div class="bc-grid">${events.map(renderCard).join('')}</div>`;
  }

  return {
    title: data.heading || 'Events',
    html: `
      <section class="bc-section bc-layout-events-${layout}">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            <h1 class="bc-display">${esc(data.heading || 'Events')}</h1>
            ${data.description ? `<p class="bc-lead">${esc(data.description)}</p>` : ''}
          </div>
          ${listHtml}
        </div>
      </section>

      <div id="bc-rsvp-modal" style="display:none; position:fixed; inset:0; z-index:50; background:rgba(0,0,0,0.65); align-items:center; justify-content:center; padding:1.25rem;">
        <div class="bc-card" style="max-width:440px; width:100%;">
          <h2 class="bc-h2" id="bc-rsvp-heading">RSVP</h2>
          <form id="bc-rsvp-form">
            <input type="hidden" name="eventId" id="bc-rsvp-evid" />
            <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
            <label class="bc-label"><span>Email *</span><input type="email" name="email" class="bc-input" required /></label>
            <label class="bc-label"><span>Seats *</span><input type="number" name="seats" min="1" max="10" value="1" class="bc-input" required /></label>
            <div style="display:flex; gap:0.5rem;">
              <button type="submit" class="bc-btn bc-btn-primary" style="flex:1;">Confirm RSVP</button>
              <button type="button" id="bc-rsvp-close" class="bc-btn bc-btn-outline">Cancel</button>
            </div>
            <div id="bc-rsvp-result" style="margin-top:0.75rem; font-size:0.9rem;"></div>
          </form>
        </div>
      </div>

      <script>
        (function() {
          const modal = document.getElementById('bc-rsvp-modal');
          const resEl = document.getElementById('bc-rsvp-result');
          document.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-rsvp-id]');
            if (btn) {
              document.getElementById('bc-rsvp-evid').value = btn.dataset.rsvpId;
              document.getElementById('bc-rsvp-heading').textContent = 'RSVP: ' + btn.dataset.rsvpTitle;
              resEl.textContent = '';
              modal.style.display = 'flex';
            }
            if (e.target.id === 'bc-rsvp-close' || e.target === modal) modal.style.display = 'none';
          });
          document.getElementById('bc-rsvp-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = new FormData(e.target);
            try {
              const res = await fetch('/api/public/events/rsvp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(Object.fromEntries(fd.entries()))
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'RSVP failed');
              resEl.textContent = 'RSVP confirmed!';
              resEl.style.color = 'hsl(var(--primary))';
              e.target.reset();
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });
        })();
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'rsvp') {
    try {
      const rsvp = submitRsvp(ctx, body);
      return { status: 201, data: { ok: true, rsvp } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}
