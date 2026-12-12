import { getMediaSplitData } from '../shared/service.js';

export function renderSection({ ctx }) {
  const d = getMediaSplitData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('media-split');
  const slotDef = ctx.getModule('media-split')?.manifest?.imageSlots?.mediaImage || { aspectRatio: '4 / 3', label: 'Section Image' };
  const imgSlot = ctx.renderImageSlot(d.mediaImage, slotDef);

  const copyHtml = `<div>
    ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
    <h2 class="bc-h1">${esc(d.heading)}</h2>
    <p class="bc-lead">${esc(d.body || '')}</p>
    ${d.ctaLabel ? `<a href="${esc(d.ctaHref || '/')}" class="bc-btn bc-btn-primary">${esc(d.ctaLabel)}</a>` : ''}
  </div>`;

  if (layout === 'framed-card') {
    return `<section class="bc-section"><div class="bc-container"><div class="bc-card bc-split">${copyHtml}<div>${imgSlot}</div></div></div></section>`;
  }
  if (layout === 'image-left') {
    return `<section class="bc-section"><div class="bc-container bc-split"><div>${imgSlot}</div>${copyHtml}</div></section>`;
  }
  return `<section class="bc-section"><div class="bc-container bc-split">${copyHtml}<div>${imgSlot}</div></div></section>`;
}
