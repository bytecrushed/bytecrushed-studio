import { getCtaData } from '../shared/service.js';

export function renderSection({ ctx }) {
  const d = getCtaData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('cta-banner');
  const slotDef = ctx.getModule('cta-banner')?.manifest?.imageSlots?.bannerImage || { aspectRatio: '16 / 9', label: 'Banner Image' };

  const actions = `<div class="bc-hero-actions">
    ${d.primaryLabel ? `<a href="${esc(d.primaryHref || '/contact')}" class="bc-btn bc-btn-primary">${esc(d.primaryLabel)}</a>` : ''}
    ${d.secondaryLabel ? `<a href="${esc(d.secondaryHref || '/about')}" class="bc-btn bc-btn-outline">${esc(d.secondaryLabel)}</a>` : ''}
  </div>`;

  if (layout === 'split-cta') {
    return `<section class="bc-section bc-section-muted"><div class="bc-container bc-split">
      <div>
        ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
        <h2 class="bc-h1">${esc(d.heading)}</h2>
        ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
        ${actions}
      </div>
      <div>${ctx.renderImageSlot(d.bannerImage, slotDef)}</div>
    </div></section>`;
  }

  if (layout === 'framed-card') {
    return `<section class="bc-section"><div class="bc-container"><div class="bc-card" style="padding:2.5rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1.5rem;">
      <div style="max-width:60ch;">
        ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
        <h2 class="bc-h2" style="margin-bottom:0.4rem;">${esc(d.heading)}</h2>
        ${d.description ? `<p class="bc-muted" style="margin:0;">${esc(d.description)}</p>` : ''}
      </div>
      ${actions}
    </div></div></section>`;
  }

  return `<section class="bc-section bc-section-muted"><div class="bc-container" style="text-align:center; max-width:740px;">
    ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
    <h2 class="bc-h1">${esc(d.heading)}</h2>
    ${d.description ? `<p class="bc-lead" style="margin:0 auto 1.75rem;">${esc(d.description)}</p>` : ''}
    <div style="display:flex; justify-content:center;">${actions}</div>
  </div></section>`;
}
