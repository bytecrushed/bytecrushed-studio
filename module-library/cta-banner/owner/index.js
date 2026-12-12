import { getCtaData, saveCtaData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getCtaData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Call-to-Action Banner</h1><p class="bc-muted">Edit callout copy, action buttons, and banner image slot.</p></div>
    <div class="bc-panel">
      <form id="bc-cta-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(d.description || '')}</textarea></label>
        <div style="display:grid; grid-template-columns:1fr 1fr 1fr 1fr; gap:0.75rem;">
          <label class="bc-label"><span>Primary Label</span><input type="text" name="primaryLabel" class="bc-input" value="${esc(d.primaryLabel || '')}" /></label>
          <label class="bc-label"><span>Primary Link</span><input type="text" name="primaryHref" class="bc-input" value="${esc(d.primaryHref || '')}" /></label>
          <label class="bc-label"><span>Secondary Label</span><input type="text" name="secondaryLabel" class="bc-input" value="${esc(d.secondaryLabel || '')}" /></label>
          <label class="bc-label"><span>Secondary Link</span><input type="text" name="secondaryHref" class="bc-input" value="${esc(d.secondaryHref || '')}" /></label>
        </div>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Banner Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-cb-up" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-cb-clr" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-cb-url" class="bc-input" placeholder="Image URL" value="${esc(d.bannerImage?.url || '')}" />
            <input type="text" id="bc-cb-alt" class="bc-input" placeholder="Alt text" value="${esc(d.bannerImage?.alt || '')}" />
          </div>
        </div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-cb-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        const u=document.getElementById('bc-cb-url'), a=document.getElementById('bc-cb-alt');
        document.getElementById('bc-cb-up').addEventListener('change', e=>{const f=e.target.files?.[0]; if(!f)return; const r=new FileReader(); r.onload=()=>u.value=r.result; r.readAsDataURL(f);});
        document.getElementById('bc-cb-clr').addEventListener('click', ()=>{u.value='';a.value='';});
        document.getElementById('bc-cta-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/cta-banner', 'POST', { ...Object.fromEntries(fd.entries()), bannerImage: { url: u.value, alt: a.value } });
          document.getElementById('bc-cb-st').textContent = 'Saved!';
        });
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getCtaData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveCtaData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
