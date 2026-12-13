import { getGalleryData, saveGalleryData } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const data = getGalleryData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Gallery Page Text</h1>
      <p class="bc-muted">Edit the gallery heading and intro copy. Images, captions, and ordering are managed on the Gallery feature page.</p>
    </div>
    <div class="bc-panel">
      <form id="bc-gallery-text-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow Label</span><input type="text" name="galleryEyebrow" class="bc-input" value="${esc(data.galleryEyebrow || '')}" /></label>
          <label class="bc-label"><span>Gallery Heading</span><input type="text" name="galleryTitle" class="bc-input" value="${esc(data.galleryTitle || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="galleryDescription" rows="2" class="bc-textarea">${esc(data.galleryDescription || '')}</textarea></label>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Text</button>
          <span id="bc-gallery-text-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>
    <script>
      (function() {
        document.getElementById('bc-gallery-text-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/gallery', 'POST', {
            galleryEyebrow: fd.get('galleryEyebrow'),
            galleryTitle: fd.get('galleryTitle'),
            galleryDescription: fd.get('galleryDescription')
          });
          document.getElementById('bc-gallery-text-status').textContent = 'Saved!';
        });
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  const data = getGalleryData(ctx);
  const images = data.images || [];

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem;">
      <div>
        <h1>Gallery Images</h1>
        <p class="bc-muted">Upload, caption, categorize, and reorder gallery images. Page heading and intro are managed in <a href="/manage/edit" class="bc-link">Edit Website</a>.</p>
      </div>
      <label class="bc-btn bc-btn-primary" style="cursor:pointer;">Upload Images<input type="file" id="bc-gallery-upload" accept="image/*" multiple style="display:none;" /></label>
    </div>

    <div class="bc-panel">
      <div style="display:flex; align-items:end; gap:0.75rem; flex-wrap:wrap; margin-bottom:1rem;">
        <label class="bc-label" style="max-width:260px;"><span>Default collection for new images</span><input id="bc-gallery-default-collection" class="bc-input" placeholder="e.g. Weddings, Projects, Studio" /></label>
        <button type="button" id="bc-add-img-slot" class="bc-btn bc-btn-outline">+ Add Image Slot</button>
        <button type="button" id="bc-gallery-save" class="bc-btn bc-btn-primary">Save Changes</button>
        <span id="bc-gallery-status" class="bc-status-msg"></span>
      </div>
      <div id="bc-gallery-list" style="display:flex; flex-direction:column; gap:0.75rem;"></div>
    </div>

    <script>
      (function() {
        function esc(value) {
          return String(value == null ? '' : value).replace(/[&<>"']/g, function(c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
          });
        }
        let images = ${JSON.stringify(images)};
        const listEl = document.getElementById('bc-gallery-list');
        const statusEl = document.getElementById('bc-gallery-status');
        const defaultCollection = document.getElementById('bc-gallery-default-collection');

        function setStatus(text) { statusEl.textContent = text || ''; }

        function render() {
          if (!images.length) {
            listEl.innerHTML = '<p class="bc-muted">No images yet. Upload images or add a slot.</p>';
            return;
          }
          listEl.innerHTML = images.map((image, idx) => \`
            <div class="bc-gallery-item" data-idx="\${idx}">
              <div class="bc-gallery-thumb">
                \${image.url
                  ? '<img src="' + esc(window.bcAssetUrl(image.url)) + '" alt="' + esc(image.alt || image.caption || '') + '" />'
                  : '<span class="bc-muted" style="font-size:0.75rem;">No image</span>'}
              </div>
              <div class="bc-gallery-fields">
                <label class="bc-label"><span>Caption</span><input class="bc-input" data-field="caption" data-idx="\${idx}" value="\${esc(image.caption || '')}" /></label>
                <label class="bc-label"><span>Alt text</span><input class="bc-input" data-field="alt" data-idx="\${idx}" value="\${esc(image.alt || '')}" placeholder="Describe the image" /></label>
                <label class="bc-label"><span>Collection</span><input class="bc-input" data-field="collection" data-idx="\${idx}" value="\${esc(image.collection || '')}" /></label>
                <label class="bc-label" style="grid-column:1 / -1;"><span>Image URL</span><input class="bc-input" data-field="url" data-idx="\${idx}" value="\${esc(image.url || '')}" placeholder="Media library URL or external image URL" /></label>
              </div>
              <div class="bc-gallery-actions">
                <label class="bc-btn bc-btn-outline" style="cursor:pointer;">Upload<input type="file" accept="image/*" data-upload="\${idx}" style="display:none;" /></label>
                <button type="button" class="bc-btn bc-btn-outline" data-edit="\${idx}" \${image.url ? '' : 'disabled'}>Edit</button>
                <button type="button" class="bc-btn bc-btn-outline" data-move="-1" data-idx="\${idx}" \${idx === 0 ? 'disabled' : ''}>↑</button>
                <button type="button" class="bc-btn bc-btn-outline" data-move="1" data-idx="\${idx}" \${idx === images.length - 1 ? 'disabled' : ''}>↓</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${idx}">×</button>
              </div>
            </div>
          \`).join('');
        }

        listEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          if (!Number.isNaN(idx) && field) {
            images[idx][field] = e.target.value;
          }
        });

        listEl.addEventListener('change', async (e) => {
          const uploadIdx = e.target.dataset.upload;
          if (uploadIdx === undefined) return;
          const file = e.target.files && e.target.files[0];
          if (!file) return;
          try {
            const item = await window.bcMediaUpload(file, images[Number(uploadIdx)].caption || file.name);
            const image = images[Number(uploadIdx)];
            image.url = item.url;
            if (!image.caption) image.caption = item.name;
            if (!image.alt) image.alt = item.alt || image.caption || '';
            render();
            setStatus('Image uploaded');
          } catch (err) {
            setStatus(err.message || 'Upload failed');
          }
          e.target.value = '';
        });

        listEl.addEventListener('click', (e) => {
          const editIdx = e.target.dataset.edit;
          if (editIdx !== undefined) {
            const image = images[Number(editIdx)];
            if (!image || !image.url) return;
            window.bcOpenImageEditor({
              url: window.bcAssetUrl(image.url),
              name: image.caption || 'gallery-image',
              alt: image.alt || image.caption || '',
              onSaved: function(item) {
                image.url = item.url;
                if (!image.alt) image.alt = item.alt || image.caption || '';
                render();
                setStatus('Edited image saved');
              }
            });
            return;
          }
          const delIdx = e.target.dataset.del;
          if (delIdx !== undefined) {
            images.splice(Number(delIdx), 1);
            render();
            return;
          }
          const move = e.target.dataset.move;
          if (move !== undefined) {
            const idx = Number(e.target.dataset.idx);
            const target = idx + Number(move);
            if (target >= 0 && target < images.length) {
              const temp = images[idx];
              images[idx] = images[target];
              images[target] = temp;
              render();
            }
          }
        });

        document.getElementById('bc-gallery-upload').addEventListener('change', async (e) => {
          const files = Array.prototype.slice.call(e.target.files || []);
          if (!files.length) return;
          setStatus('Uploading ' + files.length + ' image' + (files.length === 1 ? '' : 's') + '...');
          try {
            for (let i = 0; i < files.length; i++) {
              const item = await window.bcMediaUpload(files[i], files[i].name);
              images.push({
                id: 'img-' + Date.now() + '-' + i,
                url: item.url,
                caption: item.name,
                alt: item.alt || item.name,
                collection: String(defaultCollection.value || '').trim() || 'Uploads'
              });
            }
            render();
            setStatus('Uploaded');
          } catch (err) {
            setStatus(err.message || 'Upload failed');
          }
          e.target.value = '';
        });

        document.getElementById('bc-add-img-slot').addEventListener('click', () => {
          images.push({
            id: 'slot-' + Date.now(),
            url: '',
            caption: 'New image',
            alt: '',
            collection: String(defaultCollection.value || '').trim() || 'General'
          });
          render();
        });

        document.getElementById('bc-gallery-save').addEventListener('click', async () => {
          try {
            await window.bcOwnerFetch('/api/owner/gallery', 'POST', { images });
            setStatus('Saved!');
          } catch (err) {
            setStatus(err.message || 'Save failed');
          }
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
