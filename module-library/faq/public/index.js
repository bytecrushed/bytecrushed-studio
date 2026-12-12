import { getFaqData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/faq';
}

export function renderSection({ ctx }) {
  const d = getFaqData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('faq');
  const items = d.items || [];

  const accordionHtml = items.map((it) => `
    <details class="bc-card" style="padding:1.15rem 1.35rem; margin-bottom:0.75rem;">
      <summary style="font-weight:600; cursor:pointer; list-style:none; display:flex; justify-content:space-between; align-items:center;">
        <span>${esc(it.question)}</span><span class="bc-muted">+</span>
      </summary>
      <p class="bc-muted" style="margin:0.75rem 0 0; font-size:0.95rem;">${esc(it.answer)}</p>
    </details>`).join('');

  if (layout === 'two-column-qa') {
    return `<section class="bc-section"><div class="bc-container">
      <div style="max-width:640px; margin-bottom:2.5rem;">${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}<h2 class="bc-h1">${esc(d.heading)}</h2></div>
      <div class="bc-grid" style="grid-template-columns:repeat(auto-fit, minmax(340px, 1fr));">
        ${items.map((it) => `<div class="bc-card"><h3 style="margin:0 0 0.5rem; font-size:1.05rem;">${esc(it.question)}</h3><p class="bc-muted" style="margin:0; font-size:0.925rem;">${esc(it.answer)}</p></div>`).join('')}
      </div>
    </div></section>`;
  }

  if (layout === 'split-faq') {
    return `<section class="bc-section"><div class="bc-container bc-split" style="align-items:start;">
      <div>${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}<h2 class="bc-h1">${esc(d.heading)}</h2></div>
      <div>${accordionHtml}</div>
    </div></section>`;
  }

  return `<section class="bc-section"><div class="bc-container" style="max-width:780px;">
    <div style="text-align:center; margin-bottom:2.5rem;">${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}<h2 class="bc-h1">${esc(d.heading)}</h2></div>
    ${accordionHtml}
  </div></section>`;
}

export function render({ ctx }) {
  return { title: 'FAQ', html: renderSection({ ctx }) };
}
