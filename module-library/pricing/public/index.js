import { getPricingData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/pricing';
}

export function renderSection({ ctx }) {
  const d = getPricingData(ctx);
  const esc = ctx.escapeHtml;
  const layout = ctx.getModuleLayout('pricing');
  const tiers = d.tiers || [];

  const card = (t) => `
    <div class="bc-card" style="display:flex; flex-direction:column; ${t.featured ? 'border-color:hsl(var(--primary)); box-shadow:var(--shadow-md);' : ''}">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong style="font-size:1.15rem;">${esc(t.name)}</strong>
        ${t.featured ? '<span class="bc-badge">Recommended</span>' : ''}
      </div>
      <div style="margin:1rem 0 0.35rem; font-size:2.25rem; font-weight:700;">${esc(t.price)} <span class="bc-muted" style="font-size:0.85rem; font-weight:400;">/ ${esc(t.period || '')}</span></div>
      <p class="bc-muted" style="margin:0 0 1.25rem; font-size:0.9rem;">${esc(t.description || '')}</p>
      <ul style="list-style:none; padding:0; margin:0 0 1.5rem; display:grid; gap:0.5rem; flex:1; font-size:0.9rem;">
        ${(t.features || []).map((f) => `<li>✓ ${esc(f)}</li>`).join('')}
      </ul>
      <a href="${esc(t.ctaHref || '/contact')}" class="bc-btn ${t.featured ? 'bc-btn-primary' : 'bc-btn-outline'}" style="width:100%;">${esc(t.ctaLabel || 'Get Started')}</a>
    </div>`;

  let body = '';
  if (layout === 'comparison-rows') {
    body = `<div style="display:flex; flex-direction:column; gap:1rem;">${tiers.map((t) => `
      <div class="bc-card" style="display:grid; grid-template-columns:1.2fr 2fr auto; gap:1.5rem; align-items:center; ${t.featured ? 'border-color:hsl(var(--primary));' : ''}">
        <div><strong style="font-size:1.2rem;">${esc(t.name)}</strong><div style="font-size:1.5rem; font-weight:700; margin-top:0.25rem;">${esc(t.price)}</div></div>
        <div class="bc-muted" style="font-size:0.92rem;">${(t.features || []).map((f) => esc(f)).join(' • ')}</div>
        <a href="${esc(t.ctaHref || '/contact')}" class="bc-btn ${t.featured ? 'bc-btn-primary' : 'bc-btn-outline'}">${esc(t.ctaLabel || 'Select')}</a>
      </div>`).join('')}</div>`;
  } else if (layout === 'two-tier-split') {
    body = `<div class="bc-grid" style="grid-template-columns:repeat(auto-fit, minmax(320px, 1fr)); max-width:860px; margin:0 auto;">${tiers.slice(0, 2).map(card).join('')}</div>`;
  } else {
    body = `<div class="bc-grid">${tiers.map(card).join('')}</div>`;
  }

  return `<section class="bc-section"><div class="bc-container">
    <div style="text-align:center; max-width:640px; margin:0 auto 3rem;">
      ${d.eyebrow ? `<span class="bc-eyebrow">${esc(d.eyebrow)}</span>` : ''}
      <h2 class="bc-h1">${esc(d.heading)}</h2>
      ${d.description ? `<p class="bc-lead" style="margin:0 auto;">${esc(d.description)}</p>` : ''}
    </div>
    ${body}
  </div></section>`;
}

export function render({ ctx }) {
  return { title: 'Pricing', html: renderSection({ ctx }) };
}
