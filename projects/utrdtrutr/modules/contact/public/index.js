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

  const formCardHtml = (grid = false) => `
    <div class="bc-card bc-contact-form-card">
      <form id="bc-contact-form" class="${grid ? 'bc-contact-form-grid' : ''}">
        ${fieldsHtml}
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">${esc(settings.submitButtonLabel || 'Submit')}</button>
        <div id="bc-contact-result" style="margin-top:1rem; font-size:0.9rem;"></div>
      </form>
    </div>`;

  const infoListHtml = `
    <div style="display:grid; gap:1rem; margin:1.75rem 0;">
      ${settings.contactEmail ? `<div><div class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.15rem;">Email</div><div style="font-weight:500;">${esc(settings.contactEmail)}</div></div>` : ''}
      ${settings.contactPhone ? `<div><div class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.15rem;">Telephone</div><div style="font-weight:500;">${esc(settings.contactPhone)}</div></div>` : ''}
      ${settings.address ? `<div><div class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.15rem;">Address</div><div style="font-weight:500;">${esc(settings.address)}</div></div>` : ''}
      ${settings.openingHours ? `<div><div class="bc-muted" style="font-size:0.75rem; font-weight:600; margin-bottom:0.15rem;">Hours</div><div class="bc-muted">${esc(settings.openingHours)}</div></div>` : ''}
    </div>`;

  const locSlot = ctx.renderImageSlot(settings.locationImage, locDef);
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : null;
  const brandLogo = biz?.brandLogo || {};
  const logoHtml = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:42px; max-width:170px; width:auto; object-fit:contain; margin:0 0 1rem;" />`
    : '';
  const logoCentered = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:42px; max-width:170px; width:auto; object-fit:contain; margin:0 auto 1rem;" />`
    : '';

  let layoutHtml = '';
  if (layout === 'contact-form' || layout === 'centered-form') {
    layoutHtml = `
      <section class="bc-block bc-block-contact-form bc-section" data-bc-source="hyperui:marketing/contact-forms/1">
        <div class="bc-container bc-contact-form">
          <div class="bc-contact-form-head">
            ${logoCentered}
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
          </div>
          ${formCardHtml()}
          ${infoListHtml}
        </div>
      </section>`;
  } else if (layout === 'contact-grid') {
    layoutHtml = `
      <section class="bc-block bc-block-contact-grid bc-section" data-bc-source="hyperui:marketing/contact-forms/4">
        <div class="bc-container bc-contact-grid">
          <div class="bc-contact-grid-head">
            ${logoHtml}
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${infoListHtml}
          </div>
          ${formCardHtml(true)}
        </div>
      </section>`;
  } else if (layout === 'contact-split' || layout === 'split-editorial') {
    layoutHtml = `
      <section class="bc-block bc-block-contact-split bc-section" data-bc-source="hyperui:marketing/contact-forms/5">
        <div class="bc-container bc-split bc-contact-split">
          <div>
            ${logoHtml}
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${infoListHtml}
            ${locSlot}
          </div>
          <div>${formCardHtml()}</div>
        </div>
      </section>`;
  } else {
    // Default: split-contact
    layoutHtml = `
      <section class="bc-section bc-layout-contact-${layout}">
        <div class="bc-container bc-split" style="align-items:start;">
          <div>
            ${logoHtml}
            <h1 class="bc-display">${esc(settings.heading || 'Contact')}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${infoListHtml}
            ${locSlot}
          </div>
          <div>${formCardHtml()}</div>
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
