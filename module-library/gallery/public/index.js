import { getGalleryData } from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/gallery';
}

export function render({ ctx }) {
  const data = getGalleryData(ctx);
  const esc = ctx.escapeHtml;
  const images = data.images || [];

  const cards = images
    .map(
      (img, idx) => `
      <figure class="bc-card" style="padding:0; overflow:hidden; margin:0; cursor:pointer;" data-lightbox-idx="${idx}">
        <img src="${esc(img.url)}" alt="${esc(img.caption || '')}" style="width:100%; height:220px; object-fit:cover; display:block;" />
        <figcaption style="padding:0.75rem 1rem; display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
          <span style="font-size:0.9rem; font-weight:500;">${esc(img.caption || '')}</span>
          ${img.collection ? `<span class="bc-badge">${esc(img.collection)}</span>` : ''}
        </figcaption>
      </figure>`
    )
    .join('');

  return {
    title: data.galleryTitle || 'Gallery',
    html: `
      <section class="bc-section">
        <div class="bc-container">
          <h1 style="font-size:2.25rem; margin:0 0 0.5rem;">${esc(data.galleryTitle || 'Gallery')}</h1>
          <p class="bc-muted" style="margin:0 0 2rem;">${esc(data.galleryDescription || '')}</p>
          ${images.length ? `<div class="bc-grid">${cards}</div>` : '<p class="bc-muted">No images in gallery yet.</p>'}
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
              if (item) {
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
