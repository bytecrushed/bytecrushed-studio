import { getBaseData, saveBaseData } from '../shared/service.js';

export function renderOwnerPage({ ctx }) {
  const { header = {}, footer = {} } = getBaseData(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Header, Navigation & Footer</h1>
      <p class="bc-muted">Manage your website's global header, navigation links, branding, and footer content.</p>
    </div>

    <form id="bc-base-form" class="bc-form">
      <div class="bc-panel">
        <h2 style="margin-top:0;">Header & Navigation</h2>
        <label class="bc-label">
          <span>Brand Name</span>
          <input type="text" name="brandName" class="bc-input" value="${esc(header.brandName || '')}" required />
        </label>
        <label class="bc-label">
          <span>Logo Image URL (optional)</span>
          <input type="text" name="logoUrl" class="bc-input" value="${esc(header.logoUrl || '')}" placeholder="https://..." />
        </label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label">
            <span>CTA Button Label</span>
            <input type="text" name="ctaLabel" class="bc-input" value="${esc(header.ctaLabel || '')}" />
          </label>
          <label class="bc-label">
            <span>CTA Button Link</span>
            <input type="text" name="ctaHref" class="bc-input" value="${esc(header.ctaHref || '/contact')}" />
          </label>
        </div>
        <div style="display:flex; gap:1.5rem; margin:0.5rem 0 1rem;">
          <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.9rem;">
            <input type="checkbox" name="sticky" ${header.sticky !== false ? 'checked' : ''} /> Sticky Header
          </label>
          <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.9rem;">
            <input type="checkbox" name="showCta" ${header.showCta ? 'checked' : ''} /> Show CTA Button
          </label>
        </div>

        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong>Header Navigation Items</strong>
            <button type="button" id="bc-add-nav" class="bc-btn bc-btn-outline">+ Add Link</button>
          </div>
          <div id="bc-nav-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        </div>
      </div>

      <div class="bc-panel">
        <h2 style="margin-top:0;">Footer & Contact Info</h2>
        <label class="bc-label">
          <span>Footer Brand Description</span>
          <textarea name="brandDescription" rows="2" class="bc-textarea">${esc(footer.brandDescription || '')}</textarea>
        </label>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label">
            <span>Contact Email</span>
            <input type="text" name="contactEmail" class="bc-input" value="${esc(footer.contactEmail || '')}" />
          </label>
          <label class="bc-label">
            <span>Contact Phone</span>
            <input type="text" name="contactPhone" class="bc-input" value="${esc(footer.contactPhone || '')}" />
          </label>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:1rem;">
          <label class="bc-label">
            <span>Address</span>
            <input type="text" name="address" class="bc-input" value="${esc(footer.address || '')}" />
          </label>
          <label class="bc-label">
            <span>Copyright Text</span>
            <input type="text" name="copyrightText" class="bc-input" value="${esc(footer.copyrightText || '')}" required />
          </label>
        </div>

        <div style="margin-top:0.5rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
            <strong>Footer Links</strong>
            <button type="button" id="bc-add-footer-link" class="bc-btn bc-btn-outline">+ Add Footer Link</button>
          </div>
          <div id="bc-footer-links" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
        </div>
      </div>

      <div class="bc-form-actions">
        <button type="submit" class="bc-btn bc-btn-primary">Save Header & Footer</button>
        <span id="bc-base-status" class="bc-status-msg"></span>
      </div>
    </form>

    <script>
      (function() {
        let navItems = ${JSON.stringify(header.navItems || [])};
        let footerLinks = ${JSON.stringify(footer.links || [])};
        const navListEl = document.getElementById('bc-nav-list');
        const footerListEl = document.getElementById('bc-footer-links');

        function renderNavList() {
          navListEl.innerHTML = '';
          navItems.forEach((item, idx) => {
            const row = document.createElement('div');
            row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr auto; gap:0.5rem; align-items:center;';
            row.innerHTML = \`
              <input type="text" class="bc-input" placeholder="Label" value="\${(item.label || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="label" />
              <input type="text" class="bc-input" placeholder="/path" value="\${(item.href || '').replace(/"/g, '&quot;')}" data-idx="\${idx}" data-field="href" />
              <div class="bc-row-actions">
                <button type="button" class="bc-btn bc-btn-outline" data-move="-1" data-idx="\${idx}">↑</button>
                <button type="button" class="bc-btn bc-btn-outline" data-move="1" data-idx="\${idx}">↓</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${idx}">×</button>
              </div>
            \`;
            navListEl.appendChild(row);
          });
        }

        function renderFooterLinks() {
          footerListEl.innerHTML = '';
          footerLinks.forEach((item, idx) => {
            const row = document.createElement('div');
            row.style.cssText = 'display:grid; grid-template-columns:1fr 1fr auto; gap:0.5rem;';
            row.innerHTML = \`
              <input type="text" class="bc-input" value="\${(item.label || '').replace(/"/g, '&quot;')}" data-fidx="\${idx}" data-ffield="label" placeholder="Label" />
              <input type="text" class="bc-input" value="\${(item.href || '').replace(/"/g, '&quot;')}" data-fidx="\${idx}" data-ffield="href" placeholder="/path" />
              <button type="button" class="bc-btn bc-btn-danger" data-fdel="\${idx}">×</button>
            \`;
            footerListEl.appendChild(row);
          });
        }

        navListEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.idx);
          const field = e.target.dataset.field;
          if (!Number.isNaN(idx) && field) navItems[idx][field] = e.target.value;
        });

        navListEl.addEventListener('click', (e) => {
          if (e.target.dataset.del !== undefined) {
            navItems.splice(Number(e.target.dataset.del), 1);
            return renderNavList();
          }
          if (e.target.dataset.move !== undefined) {
            const idx = Number(e.target.dataset.idx);
            const target = idx + Number(e.target.dataset.move);
            if (target >= 0 && target < navItems.length) {
              const tmp = navItems[idx];
              navItems[idx] = navItems[target];
              navItems[target] = tmp;
              renderNavList();
            }
          }
        });

        footerListEl.addEventListener('input', (e) => {
          const idx = Number(e.target.dataset.fidx);
          const field = e.target.dataset.ffield;
          if (!Number.isNaN(idx) && field) footerLinks[idx][field] = e.target.value;
        });

        footerListEl.addEventListener('click', (e) => {
          if (e.target.dataset.fdel !== undefined) {
            footerLinks.splice(Number(e.target.dataset.fdel), 1);
            renderFooterLinks();
          }
        });

        document.getElementById('bc-add-nav').addEventListener('click', () => {
          navItems.push({ id: 'nav-' + Date.now(), label: 'New Link', href: '/', children: [] });
          renderNavList();
        });

        document.getElementById('bc-add-footer-link').addEventListener('click', () => {
          footerLinks.push({ label: 'Link', href: '/' });
          renderFooterLinks();
        });

        document.getElementById('bc-base-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            header: {
              brandName: fd.get('brandName'),
              logoUrl: fd.get('logoUrl'),
              ctaLabel: fd.get('ctaLabel'),
              ctaHref: fd.get('ctaHref'),
              sticky: fd.get('sticky') === 'on',
              showCta: fd.get('showCta') === 'on',
              navItems
            },
            footer: {
              brandDescription: fd.get('brandDescription'),
              contactEmail: fd.get('contactEmail'),
              contactPhone: fd.get('contactPhone'),
              address: fd.get('address'),
              copyrightText: fd.get('copyrightText'),
              links: footerLinks
            }
          };
          const status = document.getElementById('bc-base-status');
          try {
            await window.bcOwnerFetch('/api/owner/base', 'POST', payload);
            status.textContent = 'Saved! Public header & footer updated.';
          } catch (err) {
            status.textContent = err.message;
          }
        });

        renderNavList();
        renderFooterLinks();
      })();
    </script>
  `;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getBaseData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: saveBaseData(ctx, body) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
