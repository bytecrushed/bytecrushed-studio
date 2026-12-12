import { getHeroData, saveHeroData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getHeroData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Hero Banner</h1><p class="bc-muted">Edit hero headline, subtitle, call-to-action buttons, and feature image slot.</p></div>
    <div class="bc-panel">
      <form id="bc-hero-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Subheading</span><textarea name="subheading" rows="2" class="bc-textarea">${esc(d.subheading || '')}</textarea></label>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Primary CTA</span><input type="text" name="primaryCtaLabel" class="bc-input" value="${esc(d.primaryCtaLabel || '')}" /></label>
          <label class="bc-label"><span>Primary Link</span><input type="text" name="primaryCtaHref" class="bc-input" value="${esc(d.primaryCtaHref || '')}" /></label>
          <label class="bc-label"><span>Secondary CTA</span><input type="text" name="secondaryCtaLabel" class="bc-input" value="${esc(d.secondaryCtaLabel || '')}" /></label>
          <label class="bc-label"><span>Secondary Link</span><input type="text" name="secondaryCtaHref" class="bc-input" value="${esc(d.secondaryCtaHref || '')}" /></label>
        </div>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Hero Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-h-up" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-h-clr" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-h-url" class="bc-input" placeholder="Image URL or upload" value="${esc(d.heroImage?.url || '')}" />
            <input type="text" id="bc-h-alt" class="bc-input" placeholder="Alt text" value="${esc(d.heroImage?.alt || '')}" />
          </div>
        </div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-h-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        const u = document.getElementById('bc-h-url'), a = document.getElementById('bc-h-alt');
        document.getElementById('bc-h-up').addEventListener('change', e => { const f=e.target.files?.[0]; if(!f)return; const r=new FileReader(); r.onload=()=>u.value=r.result; r.readAsDataURL(f); });
        document.getElementById('bc-h-clr').addEventListener('click', () => { u.value=''; a.value=''; });
        document.getElementById('bc-hero-form').addEventListener('submit', async e => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/hero', 'POST', { ...Object.fromEntries(fd.entries()), heroImage: { url: u.value, alt: a.value } });
          document.getElementById('bc-h-st').textContent = 'Saved!';
        });
      })();
    </script>`;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getHeroData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveHeroData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
