import { getGalleryData, saveGalleryData } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  return renderOwnerPage({ ctx });
}

export function renderOwnerPage({ ctx }) {
  const data = getGalleryData(ctx);
  const images = data.images || [];

  return `
    <input type="file" id="bc-gallery-upload" accept="image/*" multiple style="display:none;" />

    <div class="op-toolbar">
      <div class="op-toolbar-left">
        <div class="op-filter-pills" id="op-gal-collections"></div>
      </div>
      <div class="op-toolbar-right">
        <div class="op-search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="op-gal-search" class="bc-input" placeholder="Search captions..." />
        </div>
      </div>
    </div>

    <div id="bc-gallery-grid" class="bc-media-grid"></div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let images = ${JSON.stringify(images)};
        let pageCopy = {
          galleryEyebrow: ${JSON.stringify(data.galleryEyebrow || '')},
          galleryTitle: ${JSON.stringify(data.galleryTitle || '')},
          galleryDescription: ${JSON.stringify(data.galleryDescription || '')}
        };
        let activeCollection = '';
        const gridEl = document.getElementById('bc-gallery-grid');
        const colPillsEl = document.getElementById('op-gal-collections');
        const uploadInput = document.getElementById('bc-gallery-upload');

        window.bcMountTopbar({
          actionsHtml:
            '<button type="button" id="op-gal-copy-btn" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('settings') + '<span>Page Copy</span></button>' +
            '<button type="button" id="op-gal-pick-btn" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('media') + '<span>From Media</span></button>' +
            '<button type="button" id="op-gal-up-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('upload') + '<span>Upload Photos</span></button>',
          mobileActionsHtml:
            '<button type="button" id="op-gal-copy-mob" class="op-icon-btn" title="Page Copy">' + window.bcIcon('settings') + '</button>' +
            '<button type="button" id="op-gal-pick-mob" class="op-icon-btn" title="Add from Media">' + window.bcIcon('media') + '</button>' +
            '<button type="button" id="op-gal-up-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Add</span></button>'
        });

        async function persistGallery(toastMsg) {
          try {
            await window.bcOwnerFetch('/api/owner/gallery', 'POST', { images: images });
            render();
            if (toastMsg) window.bcToast(toastMsg);
          } catch (err) {
            window.bcToast.error(err.message || 'Save failed');
          }
        }

        function collectionsList() {
          const set = new Set();
          images.forEach(function(img) {
            const c = String(img.collection || '').trim();
            if (c) set.add(c);
          });
          return Array.from(set);
        }

        function renderCollectionPills() {
          const cols = collectionsList();
          if (activeCollection && !cols.includes(activeCollection)) activeCollection = '';
          colPillsEl.innerHTML =
            '<button type="button" class="op-filter-pill' + (!activeCollection ? ' active' : '') + '" data-gcol="">All (' + images.length + ')</button>' +
            cols.map(function(c) {
              const cnt = images.filter(function(i) { return String(i.collection || '').trim() === c; }).length;
              return '<button type="button" class="op-filter-pill' + (activeCollection === c ? ' active' : '') + '" data-gcol="' + esc(c) + '">' + esc(c) + ' (' + cnt + ')</button>';
            }).join('');
        }

        function render() {
          renderCollectionPills();
          const q = String(document.getElementById('op-gal-search').value || '').trim().toLowerCase();
          const indexed = images.map(function(img, idx) { return { img: img, idx: idx }; }).filter(function(entry) {
            if (activeCollection && String(entry.img.collection || '').trim() !== activeCollection) return false;
            if (!q) return true;
            return [entry.img.caption, entry.img.collection, entry.img.alt].join(' ').toLowerCase().includes(q);
          });

          if (!indexed.length) {
            gridEl.innerHTML = '<div class="op-surface op-empty" style="grid-column:1/-1;"><span class="op-empty-icon">' + window.bcIcon('gallery') + '</span><h3>No gallery photos yet</h3><p>Upload photos or choose from your Media Library to curate visual collections.</p></div>';
            return;
          }

          gridEl.innerHTML = indexed.map(function(entry) {
            const image = entry.img;
            const idx = entry.idx;
            return '<button type="button" class="bc-media-card" data-gidx="' + idx + '">' +
              '<span class="bc-media-thumb" style="aspect-ratio:4/3;">' +
                (image.url ? '<img src="' + esc(window.bcAssetUrl(image.url)) + '" alt="' + esc(image.alt || image.caption || '') + '" loading="lazy" />' : '<span class="op-empty" style="padding:12px;">No image</span>') +
              '</span>' +
              '<span class="bc-media-pick-name">' + esc(image.caption || 'Untitled') + '</span>' +
              '<span class="bc-stock-meta">#' + (idx + 1) + (image.collection ? (' · ' + esc(image.collection)) : '') + '</span>' +
            '</button>';
          }).join('');
        }

        function openPhotoInspector(idx) {
          const item = images[idx];
          if (!item) return;
          const cols = collectionsList();

          window.bcDrawer.open({
            title: item.caption || ('Photo #' + (idx + 1)),
            subtitle: 'Position #' + (idx + 1) + ' of ' + images.length,
            html:
              window.bcRenderImageSlot({ id: 'op-gi-url', label: 'Gallery Image', url: item.url || '', ratio: '4 / 3' }) +
              '<label class="bc-label"><span>Caption</span><input class="bc-input" id="op-gi-cap" value="' + esc(item.caption || '') + '" placeholder="Describe this work or moment..." /></label>' +
              '<label class="bc-label"><span>Collection / Album</span><input class="bc-input" id="op-gi-col" list="op-gi-col-list" value="' + esc(item.collection || '') + '" placeholder="e.g. Architecture, Studio, Weddings" /></label>' +
              '<datalist id="op-gi-col-list">' + cols.map(function(c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist>' +
              '<div style="display:flex; gap:8px;">' +
                '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" id="op-gi-prev" ' + (idx === 0 ? 'disabled' : '') + '>← Move Earlier</button>' +
                '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" id="op-gi-next" ' + (idx === images.length - 1 ? 'disabled' : '') + '>Move Later →</button>' +
              '</div>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-danger" id="op-gi-del" style="margin-right:auto;">Remove</button>' +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-gi-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-gi-save">Save Photo</button>',
            onMount: function(body, foot) {
              body.querySelector('#op-gi-prev')?.addEventListener('click', async function() {
                if (idx <= 0) return;
                const tmp = images[idx - 1]; images[idx - 1] = images[idx]; images[idx] = tmp;
                await persistGallery('Moved earlier');
                openPhotoInspector(idx - 1);
              });
              body.querySelector('#op-gi-next')?.addEventListener('click', async function() {
                if (idx >= images.length - 1) return;
                const tmp = images[idx + 1]; images[idx + 1] = images[idx]; images[idx] = tmp;
                await persistGallery('Moved later');
                openPhotoInspector(idx + 1);
              });
              foot.querySelector('#op-gi-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-gi-del').addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Remove from Gallery?', message: 'Remove this photo from your public gallery? (It remains in your Media Library.)', confirmText: 'Remove', danger: true });
                if (!ok) return;
                images.splice(idx, 1);
                await persistGallery('Photo removed');
                window.bcDrawer.close();
              });
              foot.querySelector('#op-gi-save').addEventListener('click', async function() {
                item.url = body.querySelector('#op-gi-url').value;
                item.caption = body.querySelector('#op-gi-cap').value.trim();
                item.alt = item.caption || item.alt || 'Gallery photo';
                item.collection = body.querySelector('#op-gi-col').value.trim() || 'General';
                await persistGallery('Photo saved');
                window.bcDrawer.close();
              });
            }
          });
        }

        function openPageCopyDrawer() {
          window.bcDrawer.open({
            title: 'Gallery Page Header',
            html:
              '<label class="bc-label"><span>Eyebrow Label</span><input class="bc-input" id="op-gp-eye" value="' + esc(pageCopy.galleryEyebrow) + '" /></label>' +
              '<label class="bc-label"><span>Gallery Heading</span><input class="bc-input" id="op-gp-title" value="' + esc(pageCopy.galleryTitle) + '" /></label>' +
              '<label class="bc-label"><span>Intro Description</span><textarea class="bc-textarea" rows="3" id="op-gp-desc">' + esc(pageCopy.galleryDescription) + '</textarea></label>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-gp-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-gp-save">Save Header</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-gp-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-gp-save').addEventListener('click', async function() {
                const next = {
                  galleryEyebrow: body.querySelector('#op-gp-eye').value,
                  galleryTitle: body.querySelector('#op-gp-title').value,
                  galleryDescription: body.querySelector('#op-gp-desc').value
                };
                await window.bcOwnerFetch('/api/owner/gallery', 'POST', next);
                pageCopy = next;
                window.bcDrawer.close();
                window.bcToast('Gallery heading saved');
              });
            }
          });
        }

        function addFromMedia() {
          window.bcOpenMediaPicker({
            title: 'Add Photo to Gallery',
            onSelect: async function(picked) {
              images.push({
                id: 'img-' + Date.now(),
                url: picked.url,
                caption: picked.name || '',
                alt: picked.alt || picked.name || 'Gallery image',
                collection: activeCollection || 'General'
              });
              await persistGallery('Added to gallery');
            }
          });
        }

        document.getElementById('op-gal-up-btn')?.addEventListener('click', function() { uploadInput.click(); });
        document.getElementById('op-gal-up-mob')?.addEventListener('click', function() { uploadInput.click(); });
        document.getElementById('op-gal-pick-btn')?.addEventListener('click', addFromMedia);
        document.getElementById('op-gal-pick-mob')?.addEventListener('click', addFromMedia);
        document.getElementById('op-gal-copy-btn')?.addEventListener('click', openPageCopyDrawer);
        document.getElementById('op-gal-copy-mob')?.addEventListener('click', openPageCopyDrawer);

        uploadInput.addEventListener('change', async function(e) {
          const files = Array.prototype.slice.call(e.target.files || []);
          if (!files.length) return;
          window.bcToast('Uploading ' + files.length + ' photo' + (files.length === 1 ? '' : 's') + '...');
          try {
            for (let i = 0; i < files.length; i++) {
              const item = await window.bcMediaUpload(files[i], files[i].name);
              images.push({
                id: 'img-' + Date.now() + '-' + i,
                url: item.url,
                caption: item.name,
                alt: item.alt || item.name,
                collection: activeCollection || 'General'
              });
            }
            await persistGallery('Uploaded to gallery');
          } catch (err) {
            window.bcToast.error(err.message || 'Upload failed');
          }
          e.target.value = '';
        });

        colPillsEl.addEventListener('click', function(e) {
          const btn = e.target.closest('[data-gcol]');
          if (!btn) return;
          activeCollection = btn.getAttribute('data-gcol');
          render();
        });
        document.getElementById('op-gal-search').addEventListener('input', render);
        gridEl.addEventListener('click', function(e) {
          const card = e.target.closest('[data-gidx]');
          if (!card) return;
          openPhotoInspector(Number(card.getAttribute('data-gidx')));
        });

        render();
      });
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
