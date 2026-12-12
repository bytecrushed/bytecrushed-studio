import { getFeaturesData } from '../shared/service.js';

export function renderSection({ ctx }) {
  const d = getFeaturesData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('features');
  const items = d.items || [];
  const slotDef = ctx.getModule('features')?.manifest?.imageSlots?.showcaseImage || { aspectRatio: '4 / 3', label: 'Showcase Image' };

  const cardsHtml = items.map((it, i) => `
    <div class="bc-card bc-card-interactive">
      <span class="bc-eyebrow">0${i + 1}</span>
      <h3 style="margin:0 0 0.45rem; font-size:1.15rem;">${esc(it.title)}</h3>
      <p class="bc-muted" style="margin:0; font-size:0.95rem;">${esc(it.description)}</p>
    </div>`).join('');

  if (layout === 'split-showcase') {
    return `<section class="bc-section"><div class="bc-container bc-split" style="align-items:start;">
      <div>
        ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
        <h2 class="bc-h1">${esc(d.heading)}</h2>
        ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
        ${ctx.renderImageSlot(d.showcaseImage, slotDef)}
      </div>
      <div style="display:flex; flex-direction:column; gap:1rem;">${cardsHtml}</div>
    </div></section>`;
  }

  if (layout === 'numbered-rows') {
    return `<section class="bc-section"><div class="bc-container">
      <div style="max-width:680px; margin-bottom:2.5rem;">
        ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
        <h2 class="bc-h1">${esc(d.heading)}</h2>
        ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
      </div>
      <div style="border-top:1px solid hsl(var(--border));">
        ${items.map((it, i) => `
          <div style="display:grid; grid-template-columns:80px 1fr 2fr; gap:1.5rem; padding:1.5rem 0; border-bottom:1px solid hsl(var(--border)); align-items:baseline;">
            <span class="bc-eyebrow">0${i + 1}</span>
            <strong style="font-size:1.1rem;">${esc(it.title)}</strong>
            <p class="bc-muted" style="margin:0;">${esc(it.description)}</p>
          </div>`).join('')}
      </div>
    </div></section>`;
  }

  return `<section class="bc-section"><div class="bc-container">
    <div style="max-width:680px; margin-bottom:2.5rem;">
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h2 class="bc-h1">${esc(d.heading)}</h2>
      ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
    </div>
    <div class="bc-grid">${cardsHtml}</div>
  </div></section>`;
}
