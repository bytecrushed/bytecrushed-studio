import { getGalleryCollections, getGalleryData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/gallery';
}

export function render({ reqUrl, ctx }) {
  const data = getGalleryData(ctx);
  const esc = ctx.escapeHtml;
  const allImages = data.images || [];
  const collections = getGalleryCollections(ctx);
  const collection = reqUrl?.searchParams?.get('collection') || '';
  const images = collection ? allImages.filter((image) => image.collection === collection) : allImages;
  const configuredLayout = ctx.getModuleLayout('gallery');
  const layout = ['spotlight-stack', 'masonry-flow', 'contact-sheet', 'horizontal-filmstrip'].includes(configuredLayout)
    ? configuredLayout
    : 'spotlight-stack';
  const slotDef = ctx.getModule('gallery')?.manifest?.imageSlots?.galleryItem || {
    aspectRatio: '4 / 3',
    label: 'Gallery Image Slot'
  };

  const renderFigure = (img, idx, ratio = '4 / 3', extraClass = '') => `
    <figure class="bc-card bc-card-interactive ${extraClass}" style="padding:0; overflow:hidden; margin:0; ${img.url ? 'cursor:pointer;' : ''}" ${img.url ? `data-lightbox-idx="${idx}"` : ''}>
      ${ctx.renderImageSlot({ url: img.url, alt: img.alt || img.caption || '' }, { ...slotDef, aspectRatio: ratio })}
      <figcaption style="padding:1rem 1.25rem; display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
        <span style="font-size:0.925rem; font-weight:500;">${esc(img.caption || '')}</span>
        ${img.collection ? `<span class="bc-badge">${esc(img.collection)}</span>` : ''}
      </figcaption>
    </figure>`;

  let gridHtml = '';
  if (!images.length) {
    gridHtml = `<p class="bc-muted">${collection ? 'No images in this collection yet.' : 'No image slots configured yet.'}</p>`;
  } else if (layout === 'masonry-flow') {
    gridHtml = `<div class="bc-gallery-masonry">${images
      .map((img, i) => renderFigure(img, i, i % 3 === 0 ? '4 / 5' : i % 3 === 1 ? '1 / 1' : '4 / 3'))
      .join('')}</div>`;
  } else if (layout === 'contact-sheet') {
    gridHtml = `<div class="bc-gallery-contact">${images.map((img, i) => renderFigure(img, i, '1 / 1')).join('')}</div>`;
  } else if (layout === 'horizontal-filmstrip') {
    gridHtml = `<div class="bc-gallery-filmstrip">${images.map((img, i) => renderFigure(img, i, '4 / 3')).join('')}</div>`;
  } else {
    const [lead, ...rest] = images;
    gridHtml = `
      <div class="bc-gallery-spotlight">
        <div>${renderFigure(lead, 0, '21 / 9')}</div>
        ${rest.length ? `<div class="bc-gallery-spotlight-grid">${rest.map((img, i) => renderFigure(img, i + 1, '4 / 3')).join('')}</div>` : ''}
      </div>`;
  }

  const filterPills = collections.length
    ? `<div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:2rem;">
        <a href="/gallery" class="bc-btn ${collection ? 'bc-btn-outline' : 'bc-btn-primary'}">All</a>
        ${collections
          .map((item) => `<a href="/gallery?collection=${encodeURIComponent(item)}" class="bc-btn ${collection === item ? 'bc-btn-primary' : 'bc-btn-outline'}">${esc(item)}</a>`)
          .join('')}
      </div>`
    : '';

  return {
    title: data.galleryTitle || 'Gallery',
    description: data.galleryDescription || '',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:2.5rem;">
            <h1 class="bc-display">${esc(data.galleryTitle || 'Gallery')}</h1>
            ${data.galleryDescription ? `<p class="bc-lead">${esc(data.galleryDescription)}</p>` : ''}
          </div>
          ${filterPills}
          ${gridHtml}
        </div>
      </section>

      <div id="bc-lightbox" style="display:none; position:fixed; inset:0; z-index:50; background:rgba(0,0,0,0.88); align-items:center; justify-content:center; padding:1.5rem;">
        <div style="max-width:900px; width:100%; background:hsl(var(--card)); border-radius:var(--radius); overflow:hidden;">
          <img id="bc-lb-img" src="" alt="" style="width:100%; max-height:72vh; object-fit:contain; background:#000; display:block;" />
          <div style="padding:1rem 1.25rem; display:flex; justify-content:space-between; align-items:center; gap:1rem; flex-wrap:wrap;">
            <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
              <span id="bc-lb-caption" style="font-weight:500;"></span>
              <span id="bc-lb-collection" class="bc-badge" style="display:none;"></span>
            </div>
            <div style="display:flex; align-items:center; gap:0.5rem;">
              <button type="button" id="bc-lb-prev" class="bc-btn bc-btn-outline" aria-label="Previous image">←</button>
              <span id="bc-lb-count" class="bc-muted" style="font-size:0.8rem;"></span>
              <button type="button" id="bc-lb-next" class="bc-btn bc-btn-outline" aria-label="Next image">→</button>
              <button type="button" id="bc-lb-close" class="bc-btn bc-btn-outline">Close</button>
            </div>
          </div>
        </div>
      </div>

      <script>
        (function() {
          const images = ${JSON.stringify(images)};
          const modal = document.getElementById('bc-lightbox');
          const lbImg = document.getElementById('bc-lb-img');
          const lbCap = document.getElementById('bc-lb-caption');
          const lbCollection = document.getElementById('bc-lb-collection');
          const lbCount = document.getElementById('bc-lb-count');
          let current = 0;

          function show(index) {
            const item = images[index];
            if (!item) return;
            current = index;
            lbImg.src = item.url;
            lbImg.alt = item.alt || item.caption || '';
            lbCap.textContent = item.caption || '';
            lbCollection.textContent = item.collection || '';
            lbCollection.style.display = item.collection ? 'inline-block' : 'none';
            lbCount.textContent = String(index + 1) + ' / ' + String(images.length);
          }
          function open(index) {
            if (!images[index] || !images[index].url) return;
            show(index);
            modal.style.display = 'flex';
          }
          function close() {
            modal.style.display = 'none';
          }
          function step(delta) {
            if (!images.length) return;
            let next = current + delta;
            if (next < 0) next = images.length - 1;
            if (next >= images.length) next = 0;
            show(next);
          }

          document.addEventListener('click', (e) => {
            const fig = e.target.closest('[data-lightbox-idx]');
            if (fig) {
              open(Number(fig.dataset.lightboxIdx));
              return;
            }
            if (e.target.id === 'bc-lb-close' || e.target === modal) close();
            if (e.target.id === 'bc-lb-prev') step(-1);
            if (e.target.id === 'bc-lb-next') step(1);
          });

          document.addEventListener('keydown', (e) => {
            if (modal.style.display === 'none') return;
            if (e.key === 'Escape') close();
            if (e.key === 'ArrowLeft') step(-1);
            if (e.key === 'ArrowRight') step(1);
          });
        })();
      </script>
    `
  };
}
