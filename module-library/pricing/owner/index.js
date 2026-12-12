import { getPricingData, savePricingData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getPricingData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Pricing & Packages</h1><p class="bc-muted">Manage pricing tiers, features, and call-to-action links.</p></div>
    <div class="bc-panel">
      <form id="bc-pr-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(d.description || '')}</textarea></label>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <strong>Tiers</strong><button type="button" id="bc-add-tr" class="bc-btn bc-btn-outline">+ Add Tier</button>
        </div>
        <div id="bc-tr-list" style="display:flex; flex-direction:column; gap:0.75rem;"></div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-tr-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        let tiers = ${JSON.stringify(d.tiers || [])};
        const el = document.getElementById('bc-tr-list');
        function render(){ el.innerHTML = tiers.map((t, idx) => \`<div style="border:1px solid hsl(var(--border)); padding:0.75rem; border-radius:var(--radius); display:grid; grid-template-columns:1fr 120px 1fr 2fr auto; gap:0.5rem;"><input type="text" class="bc-input" value="\${(t.name||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="name" placeholder="Name" /><input type="text" class="bc-input" value="\${(t.price||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="price" placeholder="Price" /><input type="text" class="bc-input" value="\${(t.ctaLabel||'').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="ctaLabel" placeholder="CTA" /><input type="text" class="bc-input" value="\${(t.features||[]).join(', ').replace(/"/g,'&quot;')}" data-i="\${idx}" data-f="features" placeholder="Features (comma-sep)" /><button type="button" class="bc-btn bc-btn-danger" data-d="\${idx}">×</button></div>\`).join(''); }
        el.addEventListener('input', e => { const i=Number(e.target.dataset.i), f=e.target.dataset.f; if(!f)return; if(f==='features') tiers[i].features=e.target.value.split(',').map(s=>s.trim()).filter(Boolean); else tiers[i][f]=e.target.value; });
        el.addEventListener('click', e => { if(e.target.dataset.d!==undefined){ tiers.splice(Number(e.target.dataset.d),1); render(); }});
        document.getElementById('bc-add-tr').addEventListener('click', () => { tiers.push({ name: 'New Tier', price: '$99', period: 'mo', features: ['Feature 1'], ctaLabel: 'Select', ctaHref: '/contact', featured: false }); render(); });
        document.getElementById('bc-pr-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/pricing', 'POST', { ...Object.fromEntries(fd.entries()), tiers });
          document.getElementById('bc-tr-st').textContent = 'Saved!';
        });
        render();
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getPricingData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: savePricingData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
