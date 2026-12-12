import { getGalleryData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/gallery';
}

export function render({ ctx }) {
  const data = getGalleryData(ctx);
  const esc = ctx.escapeHtml;
  const images = data.images || [];
  const layout = ctx.getModuleLayout('gallery');
  const slotDef = ctx.getModule('gallery')?.manifest?.imageSlots?.galleryItem || {
    aspectRatio: '4 / 3',
    label: 'Gallery Image Slot'
  };

  const renderFigure = (img, idx, ratio = '4 / 3') => `
    <figure class="bc-card bc-card-interactive" style="padding:0; overflow:hidden; margin:0; ${img.url ? 'cursor:pointer;' : ''}" ${img.url ? `data-lightbox-idx="${idx}"` : ''}>
      ${ctx.renderImageSlot({ url: img.url, alt: img.caption || '' }, { ...slotDef, aspectRatio: ratio })}
      <figcaption style="padding:1rem 1.25rem; display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
        <span style="font-size:0.925rem; font-weight:500;">${esc(img.caption || '')}</span>
        ${img.collection ? `<span class="bc-badge">${esc(img.collection)}</span>` : ''}
      </figcaption>
    </figure>`;

  let gridHtml = '';
  if (!images.length) {
    gridHtml = '<p class="bc-muted">No image slots configured yet.</p>';
  } else if (layout === 'editorial-gallery') {
    const [lead, ...rest] = images;
    gridHtml = `
      <div style="margin-bottom:2rem;">${renderFigure(lead, 0, '21 / 9')}</div>
      ${rest.length ? `<div class="bc-grid">${rest.map((img, i) => renderFigure(img, i + 1, '4 / 3')).join('')}</div>` : ''}
    `;
  } else if (layout === 'masonry-gallery') {
    gridHtml = `
      <style>
        .bc-masonry { column-count: 3; column-gap: 1.5rem; }
        .bc-masonry > figure { break-inside: avoid; margin-bottom: 1.5rem !important; }
        @media (max-width: 900px) { .bc-masonry { column-count: 2; } }
        @media (max-width: 600px) { .bc-masonry { column-count: 1; } }
      </style>
      <div class="bc-masonry">
        ${images.map((img, i) => renderFigure(img, i, i % 2 === 0 ? '4 / 3' : '1 / 1')).join('')}
      </div>
    `;
  } else {
    gridHtml = `<div class="bc-grid">${images.map((img, i) => renderFigure(img, i, '4 / 3')).join('')}</div>`;
  }

  return {
    title: data.galleryTitle || 'Gallery',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <div style="max-width:680px; margin-bottom:3rem;">
            ${data.galleryEyebrow ? `<span class="bc-eyebrow">${esc(data.galleryEyebrow)}</span>` : ''}
            <h1 class="bc-display">${esc(data.galleryTitle || 'Gallery')}</h1>
            ${data.galleryDescription ? `<p class="bc-lead">${esc(data.galleryDescription)}</p>` : ''}
          </div>
          ${gridHtml}
        </div>
      </section>

      <div id="bc-lightbox" style="display:none; position:fixed; inset:0; z-index:50; background:rgba(0,0,0,0.85); align-items:center; justify-content:center; padding:1.5rem;">
        <div style="max-width:860px; width:100%; background:hsl(var(--card)); border-radius:var(--radius); overflow:hidden;">
          <img id="bc-lb-img" src="" alt="" style="width:100%; max-height:70vh; object-fit:contain; background:#000; display:block;" />
          <div style="padding:1rem 1.25rem; display:flex; justify-content:space-between; align-items:center;">
            <span id="bc-lb-caption" style="font-weight:500;"></span>
            <button type="button" id="bc-lb-close" class="bc-btn bc-btn-outline">Close</button>
          </div>
        </div>
      </div>

      <script>
        (function() {
          const images = ${JSON.stringify(images)};
          const modal = document.getElementById('bc-lightbox');
          const lbImg = document.getElementById('bc-lb-img');
          const lbCap = document.getElementById('bc-lb-caption');

          document.addEventListener('click', (e) => {
            const fig = e.target.closest('[data-lightbox-idx]');
            if (fig) {
              const item = images[Number(fig.dataset.lightboxIdx)];
              if (item && item.url) {
                lbImg.src = item.url;
                lbCap.textContent = item.caption || '';
                modal.style.display = 'flex';
              }
            }
            if (e.target.id === 'bc-lb-close' || e.target === modal) {
              modal.style.display = 'none';
            }
          });
        })();
      </script>
    `
  };
}
