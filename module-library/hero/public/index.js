import { getHeroData } from '../shared/service.js';

export function renderSection({ ctx }) {
  const d = getHeroData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('hero');
  const slotDef = ctx.getModule('hero')?.manifest?.imageSlots?.heroImage || { aspectRatio: '16 / 10', label: 'Hero Image' };
  const imgSlot = ctx.renderImageSlot(d.heroImage, slotDef);

  const ctas = (d.primaryCtaLabel || d.secondaryCtaLabel)
    ? `<div class="bc-hero-actions">
        ${d.primaryCtaLabel ? `<a href="${esc(d.primaryCtaHref || '/')}" class="bc-btn bc-btn-primary">${esc(d.primaryCtaLabel)}</a>` : ''}
        ${d.secondaryCtaLabel ? `<a href="${esc(d.secondaryCtaHref || '/')}" class="bc-btn bc-btn-outline">${esc(d.secondaryCtaLabel)}</a>` : ''}
      </div>`
    : '';

  if (layout === 'centered-banner') {
    return `<section class="bc-hero"><div class="bc-container" style="text-align:center; max-width:860px;">
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h1 class="bc-display">${esc(d.heading)}</h1>
      ${d.subheading ? `<p class="bc-lead" style="margin-left:auto; margin-right:auto;">${esc(d.subheading)}</p>` : ''}
      <div style="display:flex; justify-content:center; margin-bottom:2.5rem;">${ctas}</div>
      ${imgSlot}
    </div></section>`;
  }
  if (layout === 'minimal-display') {
    return `<section class="bc-hero"><div class="bc-container">
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h1 class="bc-display" style="max-width:20ch;">${esc(d.heading)}</h1>
      ${d.subheading ? `<p class="bc-lead">${esc(d.subheading)}</p>` : ''}
      ${ctas}
    </div></section>`;
  }
  return `<section class="bc-hero"><div class="bc-container bc-split">
    <div>
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h1 class="bc-display">${esc(d.heading)}</h1>
      ${d.subheading ? `<p class="bc-lead">${esc(d.subheading)}</p>` : ''}
      ${ctas}
    </div>
    <div>${imgSlot}</div>
  </div></section>`;
}
