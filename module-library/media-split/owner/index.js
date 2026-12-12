import { getMediaSplitData, saveMediaSplitData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getMediaSplitData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>Text & Image Split Block</h1><p class="bc-muted">Edit copy, call-to-action button, and image slot.</p></div>
    <div class="bc-panel">
      <form id="bc-ms-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Body Copy</span><textarea name="body" rows="3" class="bc-textarea">${esc(d.body || '')}</textarea></label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label"><span>CTA Label</span><input type="text" name="ctaLabel" class="bc-input" value="${esc(d.ctaLabel || '')}" /></label>
          <label class="bc-label"><span>CTA Link</span><input type="text" name="ctaHref" class="bc-input" value="${esc(d.ctaHref || '')}" /></label>
        </div>
        <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong style="font-size:0.875rem;">Section Image Slot</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-ms-up" accept="image/*" style="display:none;" /></label>
              <button type="button" id="bc-ms-clr" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
            </div>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
            <input type="text" id="bc-ms-url" class="bc-input" placeholder="Image URL" value="${esc(d.mediaImage?.url || '')}" />
            <input type="text" id="bc-ms-alt" class="bc-input" placeholder="Alt text" value="${esc(d.mediaImage?.alt || '')}" />
          </div>
        </div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-ms-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        const u=document.getElementById('bc-ms-url'), a=document.getElementById('bc-ms-alt');
        document.getElementById('bc-ms-up').addEventListener('change', e=>{const f=e.target.files?.[0]; if(!f)return; const r=new FileReader(); r.onload=()=>u.value=r.result; r.readAsDataURL(f);});
        document.getElementById('bc-ms-clr').addEventListener('click', ()=>{u.value='';a.value='';});
        document.getElementById('bc-ms-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/media-split', 'POST', { ...Object.fromEntries(fd.entries()), mediaImage: { url: u.value, alt: a.value } });
          document.getElementById('bc-ms-st').textContent = 'Saved!';
        });
      })();
    </script>`;
}
export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getMediaSplitData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveMediaSplitData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
