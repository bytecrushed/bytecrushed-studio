import { getAboutData, saveAboutData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const d = getAboutData(ctx);
  const esc = ctx.escapeHtml;
  return `
    <div class="bc-owner-header"><h1>About & Story Block</h1><p class="bc-muted">Edit story copy and primary/secondary image slots.</p></div>
    <div class="bc-panel">
      <form id="bc-about-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(d.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(d.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Lead Copy</span><textarea name="lead" rows="2" class="bc-textarea">${esc(d.lead || '')}</textarea></label>
        <label class="bc-label"><span>Body Story</span><textarea name="body" rows="5" class="bc-textarea">${esc(d.body || '')}</textarea></label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
              <strong style="font-size:0.875rem;">Primary Story Image</strong>
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-af-up" accept="image/*" style="display:none;" /></label>
                <button type="button" id="bc-af-clr" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
              </div>
            </div>
            <input type="text" id="bc-af-url" class="bc-input" placeholder="Image URL" value="${esc(d.featureImage?.url || '')}" style="margin-bottom:0.4rem;" />
            <input type="text" id="bc-af-alt" class="bc-input" placeholder="Alt text" value="${esc(d.featureImage?.alt || '')}" />
          </div>
          <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
              <strong style="font-size:0.875rem;">Secondary Image</strong>
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.3rem 0.6rem; font-size:0.75rem;">Upload<input type="file" id="bc-as-up" accept="image/*" style="display:none;" /></label>
                <button type="button" id="bc-as-clr" class="bc-btn bc-btn-ghost" style="padding:0.3rem 0.6rem; font-size:0.75rem;">Remove</button>
              </div>
            </div>
            <input type="text" id="bc-as-url" class="bc-input" placeholder="Image URL" value="${esc(d.secondaryImage?.url || '')}" style="margin-bottom:0.4rem;" />
            <input type="text" id="bc-as-alt" class="bc-input" placeholder="Alt text" value="${esc(d.secondaryImage?.alt || '')}" />
          </div>
        </div>
        <div class="bc-form-actions"><button type="submit" class="bc-btn bc-btn-primary">Save Changes</button><span id="bc-a-st" class="bc-status-msg"></span></div>
      </form>
    </div>
    <script>
      (function(){
        const fu=document.getElementById('bc-af-url'), fa=document.getElementById('bc-af-alt');
        const su=document.getElementById('bc-as-url'), sa=document.getElementById('bc-as-alt');
        function wire(up, u, clr, a){ document.getElementById(up).addEventListener('change', e=>{const f=e.target.files?.[0]; if(!f)return; const r=new FileReader(); r.onload=()=>u.value=r.result; r.readAsDataURL(f);}); document.getElementById(clr).addEventListener('click', ()=>{u.value='';a.value='';}); }
        wire('bc-af-up', fu, 'bc-af-clr', fa); wire('bc-as-up', su, 'bc-as-clr', sa);
        document.getElementById('bc-about-form').addEventListener('submit', async e => {
          e.preventDefault(); const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/about', 'POST', { ...Object.fromEntries(fd.entries()), featureImage: { url: fu.value, alt: fa.value }, secondaryImage: { url: su.value, alt: sa.value } });
          document.getElementById('bc-a-st').textContent = 'Saved!';
        });
      })();
    </script>`;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getAboutData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveAboutData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
