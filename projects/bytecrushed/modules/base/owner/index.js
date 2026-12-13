import { getBaseData, getEffectiveNavigation, saveBaseData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const autoNav = getEffectiveNavigation(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Header &amp; Footer</h1>
      <p class="bc-muted">Navigation links are auto‑generated from your installed modules and page order. Branding and business details are configured in ByteCrushed Studio (Website Builder).</p>
    </div>
    <div class="bc-panel">
      <div style="margin-bottom:0.75rem;"><strong>Auto-Generated Navigation (Source of Truth)</strong></div>
      <div style="display:flex; flex-wrap:wrap; gap:0.4rem;">
        ${autoNav.map((n, i) => `<span class="bc-badge">${i + 1}. ${esc(n.label)} (${esc(n.href)})</span>`).join('')}
      </div>
      <p class="bc-muted" style="margin-top:1rem; margin-bottom:0;">To change branding, contact details, or site identity, edit the website in ByteCrushed Studio and rebuild.</p>
    </div>
  `;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getBaseData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: saveBaseData(ctx, body) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
