import { getGalleryData, saveGalleryData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const data = getGalleryData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Image Gallery</h1>
      <p class="bc-muted">Manage gallery copy, upload or replace images in each slot, edit captions, and reorder items.</p>
    </div>

    <div class="bc-panel">
      <form id="bc-gallery-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="galleryEyebrow" class="bc-input" value="${esc(data.galleryEyebrow || '')}" /></label>
          <label class="bc-label"><span>Gallery Heading</span><input type="text" name="galleryTitle" class="bc-input" value="${esc(data.galleryTitle || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="galleryDescription" rows="2" class="bc-textarea">${esc(data.galleryDescription || '')}</textarea></label>

        <div style="margin-top:0.5rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem; flex-wrap:wrap; gap:0.5rem;">
            <strong>Image Slots</strong>
            <div class="bc-row-actions">
              <label class="bc-btn bc-btn-outline" style="cursor:pointer;">
                Upload New Image
                <input type="file" id="bc-gallery-upload" accept="image/*" style="display:none;" />
              </label>
              <button type="button" id="bc-add-img-url" class="bc-btn bc-btn-outline">+ Add Image Slot</button>
            </div>
          </div>
          <div id="bc-gallery-list" style="display:flex; flex-direction:column; gap:0.75rem;"></div>
        </div>

        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Changes</button>
          <span id="bc-gallery-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        let images = ${JSON.stringify(data.images || [])};
        const listEl = document.getElementById('bc-gallery-list');

        function render() {
          listEl.innerHTML = '';
          images.forEach((img, idx) => {
            const row = document.createElement('div');
            row.style.cssText = 'display:grid; grid-template-columns:80px 1fr 1fr 120px auto; gap:0.5rem; align-items:center; border:1px solid hsl(var(--border)); padding:0.65rem; border-radius:var(--radius);';
            row.innerHTML = \`
              <div style="width:80px; height:56px; border-radius:4px; background:hsl(var(--muted)); display:flex; align-items:center; justify-content:center; overflow:hidden; font-size:0.7rem; color:hsl(var(--muted-foreground));">
                \${img.url ? '<img src="' + img.url + '" style="width:100%; height:100%; object-fit:cover;" />' : 'Empty'}
              </div>
              <input type="text" class="bc-input" placeholder="Image URL (or upload)" value="\${(img.url || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="url" />
              <input type="text" class="bc-input" placeholder="Caption" value="\${(img.caption || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="caption" />
              <input type="text" class="bc-input" placeholder="Collection" value="\${(img.collection || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="collection" />
              <div class="bc-row-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.4rem 0.6rem;">↑Img<input type="file" accept="image/*" style="display:none;" data-replace="\${idx}" /></label>
                <button type="button" class="bc-btn bc-btn-outline" data-move="-1" data-idx="\${idx}">↑</button>
                <button type="button" class="bc-btn bc-btn-outline" data-move="1" data-idx="\${idx}">↓</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${idx}">×</button>
              </div>
            \`;
            listEl.appendChild(row);
          });
        }

        listEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          if (!Number.isNaN(idx) && field) images[idx][field] = e.target.value;
        });

        listEl.addEventListener('change', (e) => {
          const repIdx = e.target.dataset.replace;
          if (repIdx !== undefined && e.target.files?.[0]) {
            const reader = new FileReader();
            reader.onload = () => {
              images[Number(repIdx)].url = reader.result;
              render();
            };
            reader.readAsDataURL(e.target.files[0]);
          }
        });

        listEl.addEventListener('click', (e) => {
          if (e.target.dataset.del !== undefined) {
            images.splice(Number(e.target.dataset.del), 1);
            return render();
          }
          if (e.target.dataset.move !== undefined) {
            const idx = Number(e.target.dataset.idx);
            const target = idx + Number(e.target.dataset.move);
            if (target >= 0 && target < images.length) {
              [images[idx], images[target]] = [images[target], images[idx]];
              render();
            }
          }
        });

        document.getElementById('bc-add-img-url').addEventListener('click', () => {
          images.push({ id: 'slot-' + Date.now(), url: '', caption: 'Lorem ipsum dolor', collection: 'General' });
          render();
        });

        document.getElementById('bc-gallery-upload').addEventListener('change', (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            images.push({ id: 'slot-' + Date.now(), url: reader.result, caption: file.name, collection: 'Uploads' });
            render();
          };
          reader.readAsDataURL(file);
        });

        document.getElementById('bc-gallery-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/gallery', 'POST', {
            galleryEyebrow: fd.get('galleryEyebrow'),
            galleryTitle: fd.get('galleryTitle'),
            galleryDescription: fd.get('galleryDescription'),
            images
          });
          document.getElementById('bc-gallery-status').textContent = 'Saved!';
        });

        render();
      })();
    </script>
  `;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getGalleryData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: saveGalleryData(ctx, body) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
