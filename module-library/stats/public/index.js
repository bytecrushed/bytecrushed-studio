import { getStatsData } from '../shared/service.js';

export function renderSection({ ctx }) {
  const d = getStatsData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('stats');
  const metrics = d.metrics || [];

  if (layout === 'card-metrics') {
    return `<section class="bc-section"><div class="bc-container">
      ${d.heading ? `<div style="margin-bottom:2rem;">${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}<h2 class="bc-h1">${esc(d.heading)}</h2></div>` : ''}
      <div class="bc-grid" style="grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));">
        ${metrics.map((m) => `<div class="bc-card"><div style="font-size:2.25rem; font-weight:700; color:hsl(var(--primary));">${esc(m.value)}</div><div class="bc-muted" style="margin-top:0.25rem; font-weight:500;">${esc(m.label)}</div></div>`).join('')}
      </div>
    </div></section>`;
  }

  if (layout === 'split-metrics') {
    return `<section class="bc-section"><div class="bc-container bc-split">
      <div>${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}<h2 class="bc-h1">${esc(d.heading || 'Key Metrics')}</h2></div>
      <div style="display:grid; grid-template-columns:1fr 1fr; gap:1.25rem;">
        ${metrics.map((m) => `<div class="bc-card"><div style="font-size:2rem; font-weight:700;">${esc(m.value)}</div><div class="bc-muted" style="font-size:0.9rem;">${esc(m.label)}</div></div>`).join('')}
      </div>
    </div></section>`;
  }

  return `<section class="bc-section" style="padding:3.25rem 0; border-top:1px solid hsl(var(--border)); border-bottom:1px solid hsl(var(--border));">
    <div class="bc-container" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:2rem; text-align:center;">
      ${metrics.map((m) => `<div><div style="font-size:clamp(1.85rem, 3vw, 2.5rem); font-weight:700; letter-spacing:-0.02em;">${esc(m.value)}</div><div class="bc-muted" style="font-size:0.9rem; margin-top:0.25rem;">${esc(m.label)}</div></div>`).join('')}
    </div>
  </section>`;
}
