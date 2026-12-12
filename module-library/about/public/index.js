import { getAboutData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/about';
}

export function renderSection({ ctx }) {
  const d = getAboutData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('about');
  const slots = ctx.getModule('about')?.manifest?.imageSlots || {};
  const feat = ctx.renderImageSlot(d.featureImage, slots.featureImage || { aspectRatio: '16 / 10', label: 'Feature Image' });
  const sec = ctx.renderImageSlot(d.secondaryImage, slots.secondaryImage || { aspectRatio: '4 / 3', label: 'Secondary Image' });
  const prose = String(d.body || '').split(/\n+/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join('');

  if (layout === 'editorial-story') {
    return `<section class="bc-section"><div class="bc-container" style="max-width:860px;">
      <div style="text-align:center; margin-bottom:2.5rem;">
        ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
        <h2 class="bc-h1">${esc(d.heading)}</h2>
        ${d.lead ? `<p class="bc-lead" style="margin:0 auto;">${esc(d.lead)}</p>` : ''}
      </div>
      <div style="margin-bottom:2.5rem;">${feat}</div>
      <div class="bc-prose" style="margin:0 auto;">${prose}</div>
    </div></section>`;
  }

  if (layout === 'dual-image-story') {
    return `<section class="bc-section"><div class="bc-container bc-split" style="align-items:start;">
      <div class="bc-card">
        ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
        <h2 class="bc-h1">${esc(d.heading)}</h2>
        ${d.lead ? `<p class="bc-lead">${esc(d.lead)}</p>` : ''}
        <div class="bc-prose">${prose}</div>
      </div>
      <div style="display:flex; flex-direction:column; gap:1.5rem;">${feat}${sec}</div>
    </div></section>`;
  }

  return `<section class="bc-section"><div class="bc-container bc-split">
    <div>${feat}</div>
    <div>
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h2 class="bc-h1">${esc(d.heading)}</h2>
      ${d.lead ? `<p class="bc-lead">${esc(d.lead)}</p>` : ''}
      <div class="bc-prose">${prose}</div>
    </div>
  </div></section>`;
}

export function render({ ctx }) {
  return { title: 'About', html: renderSection({ ctx }) };
}
