import { addSubmission, getContactData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/contact';
}

export function render({ ctx }) {
  const { settings = {} } = getContactData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('contact');
  const manifest = ctx.getModule('contact')?.manifest;
  const locDef = manifest?.imageSlots?.locationImage || { aspectRatio: '16 / 10', label: 'Location Image' };
  const suppDef = manifest?.imageSlots?.supportingImage || { aspectRatio: '4 / 3', label: 'Supporting Image' };

  const fieldsHtml = (settings.fields || [])
    .map((f) => {
      if (f.type === 'textarea') {
        return `<label class="bc-label">
          <span>${esc(f.label)}${f.required ? ' *' : ''}</span>
          <textarea name="${esc(f.name)}" rows="4" class="bc-textarea" ${f.required ? 'required' : ''}></textarea>
        </label>`;
      }
      return `<label class="bc-label">
        <span>${esc(f.label)}${f.required ? ' *' : ''}</span>
        <input type="${esc(f.type || 'text')}" name="${esc(f.name)}" class="bc-input" ${f.required ? 'required' : ''} />
      </label>`;
    })
    .join('');

  const formCardHtml = `
    <div class="bc-card">
      <form id="bc-contact-form">
        ${fieldsHtml}
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">${esc(settings.submitButtonLabel || 'Submit')}</button>
        <div id="bc-contact-result" style="margin-top:1rem; font-size:0.9rem;"></div>
      </form>
    </div>`;

  const infoListHtml = `
    <div style="display:grid; gap:1rem; margin:1.75rem 0;">
      ${settings.contactEmail ? `<div><div class="bc-eyebrow" style="margin-bottom:0.15rem;">Email</div><div style="font-weight:500;">${esc(settings.contactEmail)}</div></div>` : ''}
      ${settings.contactPhone ? `<div><div class="bc-eyebrow" style="margin-bottom:0.15rem;">Telephone</div><div style="font-weight:500;">${esc(settings.contactPhone)}</div></div>` : ''}
      ${settings.address ? `<div><div class="bc-eyebrow" style="margin-bottom:0.15rem;">Address</div><div style="font-weight:500;">${esc(settings.address)}</div></div>` : ''}
      ${settings.openingHours ? `<div><div class="bc-eyebrow" style="margin-bottom:0.15rem;">Hours</div><div class="bc-muted">${esc(settings.openingHours)}</div></div>` : ''}
    </div>`;

  const locSlot = ctx.renderImageSlot(settings.locationImage, locDef);
  const suppSlot = ctx.renderImageSlot(settings.supportingImage, suppDef);

  let layoutHtml = '';
  if (layout === 'editorial-contact') {
    layoutHtml = `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:720px; margin:0 auto 3rem; text-align:center;">
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead" style="margin:0 auto;">${esc(settings.description || '')}</p>
          </div>
          <div class="bc-split" style="margin-bottom:3.5rem; align-items:stretch;">
            <div>${locSlot}</div>
            <div>${suppSlot}</div>
          </div>
          <div class="bc-split" style="align-items:start;">
            <div class="bc-card">
              <h2 class="bc-h2">Direct Details</h2>
              ${infoListHtml}
            </div>
            ${formCardHtml}
          </div>
        </div>
      </section>`;
  } else if (layout === 'card-contact') {
    layoutHtml = `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin:0 auto 3rem; text-align:center;">
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead" style="margin:0 auto;">${esc(settings.description || '')}</p>
          </div>
          <div class="bc-grid" style="margin-bottom:3rem;">
            <div class="bc-card"><div class="bc-eyebrow">Email</div><div style="font-weight:600;">${esc(settings.contactEmail || '—')}</div></div>
            <div class="bc-card"><div class="bc-eyebrow">Telephone</div><div style="font-weight:600;">${esc(settings.contactPhone || '—')}</div></div>
            <div class="bc-card"><div class="bc-eyebrow">Location & Hours</div><div style="font-weight:600;">${esc(settings.address || '—')}</div><div class="bc-muted" style="font-size:0.85rem; margin-top:0.25rem;">${esc(settings.openingHours || '')}</div></div>
          </div>
          <div style="max-width:680px; margin:0 auto;">${formCardHtml}</div>
        </div>
      </section>`;
  } else {
    // Default: split-contact
    layoutHtml = `
      <section class="bc-section">
        <div class="bc-container bc-split" style="align-items:start;">
          <div>
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${infoListHtml}
            ${locSlot}
          </div>
          <div>${formCardHtml}</div>
        </div>
      </section>`;
  }

  return {
    title: settings.heading || 'Contact',
    html: `
      ${layoutHtml}
      <script>
        document.getElementById('bc-contact-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const resultEl = document.getElementById('bc-contact-result');
          try {
            const res = await fetch('/api/public/contact/submit', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(Object.fromEntries(fd.entries()))
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Submission failed');
            resultEl.textContent = ${JSON.stringify(settings.successMessage || 'Thank you.')};
            resultEl.style.color = 'hsl(var(--primary))';
            e.target.reset();
          } catch (err) {
            resultEl.textContent = err.message;
            resultEl.style.color = 'hsl(var(--destructive))';
          }
        });
      </script>
    `
  };
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'POST' && parts[3] === 'submit') {
    try {
      const submission = addSubmission(ctx, body);
      return { status: 201, data: { ok: true, id: submission.id } };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  return { status: 404, data: { error: 'Not found' } };
}
