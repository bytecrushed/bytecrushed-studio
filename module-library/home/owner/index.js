import { getHomeData, getHomeSectionsConfig, saveHomeData } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const data = getHomeData(ctx);
  const sections = getHomeSectionsConfig(ctx);
  const homeMod = ctx.getModule?.('home');
  const catalog = Array.isArray(homeMod?.manifest?.sectionCatalog) ? homeMod.manifest.sectionCatalog : [];

  return `
    <div class="bc-owner-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
      <div>
        <h1>Home Page</h1>
        <p class="bc-muted">Manage the sections on your Home page. Click <strong>Edit</strong> on any section to update its text, images, or layout.</p>
      </div>
      <div class="bc-row-actions">
        <button type="button" id="bc-home-open-add" class="bc-btn bc-btn-primary">+ Add Section</button>
        <a href="/" target="_blank" class="bc-btn bc-btn-outline">View Page ↗</a>
      </div>
    </div>

    <div style="display:grid; grid-template-columns:290px 1fr; gap:1rem; align-items:start;">
      <div class="bc-panel" style="margin-bottom:0; padding:1rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.75rem;">
          <strong style="font-size:0.95rem;">Page Sections</strong>
          <span id="bc-home-order-status" class="bc-status-msg"></span>
        </div>
        <div id="bc-home-active-list" style="display:flex; flex-direction:column; gap:0.5rem;"></div>
      </div>

      <div class="bc-panel" style="margin-bottom:0; padding:1rem; display:flex; flex-direction:column; gap:0.65rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <div style="display:flex; align-items:center; gap:0.35rem; flex-wrap:wrap;">
            <button type="button" id="bc-pv-scope-full" class="bc-btn bc-btn-primary" style="padding:0.35rem 0.7rem; font-size:0.8rem;">Full Page</button>
            <button type="button" id="bc-pv-scope-one" class="bc-btn bc-btn-outline" style="padding:0.35rem 0.7rem; font-size:0.8rem;">Selected Section</button>
          </div>
          <div style="display:flex; align-items:center; gap:0.35rem; flex-wrap:wrap;">
            <button type="button" id="bc-pv-vp-desktop" class="bc-btn bc-btn-primary" style="padding:0.35rem 0.7rem; font-size:0.8rem;">1080p</button>
            <button type="button" id="bc-pv-vp-tablet" class="bc-btn bc-btn-outline" style="padding:0.35rem 0.7rem; font-size:0.8rem;">Tablet</button>
            <button type="button" id="bc-pv-vp-mobile" class="bc-btn bc-btn-outline" style="padding:0.35rem 0.7rem; font-size:0.8rem;">Mobile</button>
            <button type="button" id="bc-pv-refresh" class="bc-btn bc-btn-ghost" style="padding:0.35rem 0.65rem; font-size:0.8rem;" title="Refresh preview">↻</button>
          </div>
        </div>
        <div id="bc-pv-box" style="position:relative; width:100%; aspect-ratio:16 / 9; max-height:72vh; min-height:360px; overflow:hidden; border:1px solid hsl(var(--border)); border-radius:var(--radius, 0.5rem); background:hsl(var(--muted)/0.35);">
          <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding:8px;">
            <div id="bc-pv-frame-wrap" style="position:relative; flex-shrink:0; overflow:hidden; border:1px solid hsl(var(--border)); border-radius:6px; background:#fff; box-shadow:var(--shadow-md);">
              <iframe id="bc-pv-iframe" title="Home Page Preview" style="border:0; display:block; transform-origin:top left;"></iframe>
            </div>
          </div>
          <div id="bc-pv-badge" style="pointer-events:none; position:absolute; bottom:8px; right:8px; background:hsl(var(--background)/0.92); border:1px solid hsl(var(--border)); border-radius:4px; padding:2px 8px; font-family:var(--font-mono, monospace); font-size:11px; color:hsl(var(--muted-foreground));"></div>
        </div>
      </div>
    </div>

    <!-- Add Section Popup -->
    <div class="bc-modal-backdrop" id="bc-home-add-modal" aria-hidden="true">
      <div class="bc-modal" role="dialog" aria-modal="true" aria-labelledby="bc-add-modal-title">
        <div class="bc-modal-head">
          <h2 id="bc-add-modal-title">Add Section to Home Page</h2>
          <button type="button" class="bc-btn bc-btn-ghost" data-close-modal="bc-home-add-modal" style="padding:0.25rem 0.6rem; font-size:1.1rem;">×</button>
        </div>
        <div class="bc-modal-body" id="bc-home-available-list"></div>
      </div>
    </div>

    <!-- Edit Section Popup -->
    <div class="bc-modal-backdrop" id="bc-home-edit-modal" aria-hidden="true">
      <form class="bc-modal" id="bc-home-editor-form" role="dialog" aria-modal="true" aria-labelledby="bc-edit-modal-title">
        <div class="bc-modal-head">
          <h2 id="bc-edit-modal-title">Edit Section</h2>
          <button type="button" class="bc-btn bc-btn-ghost" data-close-modal="bc-home-edit-modal" style="padding:0.25rem 0.6rem; font-size:1.1rem;">×</button>
        </div>
        <div class="bc-modal-body" id="bc-home-section-editor"></div>
        <div class="bc-modal-foot">
          <span id="bc-home-status" class="bc-status-msg" style="margin-right:auto;"></span>
          <button type="button" class="bc-btn bc-btn-outline" data-close-modal="bc-home-edit-modal">Cancel</button>
          <button type="submit" class="bc-btn bc-btn-primary">Save Changes</button>
        </div>
      </form>
    </div>

    <script>
      (function() {
        const homeData = ${JSON.stringify(data || {})};
        let sections = ${JSON.stringify(sections)};
        const catalog = ${JSON.stringify(catalog)};
        const catById = {};
        catalog.forEach((c) => { catById[c.id] = c; });

        let activeId = null;
        let focusedId = (sections.find((s) => s.enabled) || sections[0])?.id || 'hero';
        let previewViewport = 'desktop'; // 'desktop' | 'tablet' | 'mobile'
        let previewScope = 'full'; // 'full' | 'only'

        const VIEWPORTS = {
          desktop: { width: 1920, height: 1080, tag: '1920 × 1080 (16:9)' },
          tablet: { width: 768, height: 1024, tag: '768 × 1024' },
          mobile: { width: 390, height: 844, tag: '390 × 844' }
        };

        const activeListEl = document.getElementById('bc-home-active-list');
        const availListEl = document.getElementById('bc-home-available-list');
        const openAddBtn = document.getElementById('bc-home-open-add');
        const addModalEl = document.getElementById('bc-home-add-modal');
        const editModalEl = document.getElementById('bc-home-edit-modal');
        const editTitleEl = document.getElementById('bc-edit-modal-title');
        const orderStatusEl = document.getElementById('bc-home-order-status');
        const editorEl = document.getElementById('bc-home-section-editor');
        const statusEl = document.getElementById('bc-home-status');
        const pvBox = document.getElementById('bc-pv-box');
        const pvWrap = document.getElementById('bc-pv-frame-wrap');
        const pvIframe = document.getElementById('bc-pv-iframe');
        const pvBadge = document.getElementById('bc-pv-badge');
        const pvScopeFullBtn = document.getElementById('bc-pv-scope-full');
        const pvScopeOneBtn = document.getElementById('bc-pv-scope-one');
        const pvVpDeskBtn = document.getElementById('bc-pv-vp-desktop');
        const pvVpTabBtn = document.getElementById('bc-pv-vp-tablet');
        const pvVpMobBtn = document.getElementById('bc-pv-vp-mobile');
        const pvRefreshBtn = document.getElementById('bc-pv-refresh');

        function updatePreviewScale() {
          if (!pvBox || !pvWrap || !pvIframe) return;
          const vp = VIEWPORTS[previewViewport] || VIEWPORTS.desktop;
          if (previewViewport === 'mobile') {
            pvBox.style.aspectRatio = '';
            pvBox.style.height = '580px';
          } else if (previewViewport === 'tablet') {
            pvBox.style.aspectRatio = '3 / 4';
            pvBox.style.height = '';
          } else {
            pvBox.style.aspectRatio = '16 / 9';
            pvBox.style.height = '';
          }
          const pad = 16;
          const boxW = Math.max(0, Math.floor(pvBox.clientWidth - pad));
          const boxH = Math.max(0, Math.floor(pvBox.clientHeight - pad));
          const scale = boxW > 0 && boxH > 0 ? Math.min(boxW / vp.width, boxH / vp.height, 1) : 0.45;
          pvWrap.style.width = Math.floor(vp.width * scale) + 'px';
          pvWrap.style.height = Math.floor(vp.height * scale) + 'px';
          pvIframe.style.width = vp.width + 'px';
          pvIframe.style.height = vp.height + 'px';
          pvIframe.style.transform = 'scale(' + scale + ')';
          if (pvBadge) pvBadge.textContent = vp.tag + ' • ' + Math.round(scale * 100) + '%';
        }

        function reloadPreview() {
          if (!pvIframe) return;
          const manageIdx = window.location.pathname.indexOf('/manage');
          const sitePrefix = manageIdx > 0 ? window.location.pathname.slice(0, manageIdx) : '';
          const secsParam = encodeURIComponent(JSON.stringify(sections));
          let url = sitePrefix + '/manage/home/preview?sections=' + secsParam + '&t=' + Date.now();
          if (previewScope === 'only' && focusedId) {
            url += '&onlySection=' + encodeURIComponent(focusedId);
          } else if (focusedId) {
            url += '&focus=' + encodeURIComponent(focusedId);
          }
          pvIframe.src = url;
        }

        function focusPreviewSection(secId) {
          focusedId = secId;
          if (previewScope === 'only') {
            reloadPreview();
          } else if (pvIframe?.contentWindow) {
            pvIframe.contentWindow.postMessage({ type: 'bc-preview-focus', sectionId: secId }, '*');
          }
        }

        function syncPreviewButtons() {
          pvScopeFullBtn.className = 'bc-btn ' + (previewScope === 'full' ? 'bc-btn-primary' : 'bc-btn-outline');
          pvScopeOneBtn.className = 'bc-btn ' + (previewScope === 'only' ? 'bc-btn-primary' : 'bc-btn-outline');
          pvVpDeskBtn.className = 'bc-btn ' + (previewViewport === 'desktop' ? 'bc-btn-primary' : 'bc-btn-outline');
          pvVpTabBtn.className = 'bc-btn ' + (previewViewport === 'tablet' ? 'bc-btn-primary' : 'bc-btn-outline');
          pvVpMobBtn.className = 'bc-btn ' + (previewViewport === 'mobile' ? 'bc-btn-primary' : 'bc-btn-outline');
        }

        if (typeof ResizeObserver !== 'undefined' && pvBox) {
          new ResizeObserver(updatePreviewScale).observe(pvBox);
        } else {
          window.addEventListener('resize', updatePreviewScale);
        }
        pvScopeFullBtn?.addEventListener('click', () => { previewScope = 'full'; syncPreviewButtons(); reloadPreview(); });
        pvScopeOneBtn?.addEventListener('click', () => { previewScope = 'only'; syncPreviewButtons(); reloadPreview(); });
        pvVpDeskBtn?.addEventListener('click', () => { previewViewport = 'desktop'; syncPreviewButtons(); updatePreviewScale(); });
        pvVpTabBtn?.addEventListener('click', () => { previewViewport = 'tablet'; syncPreviewButtons(); updatePreviewScale(); });
        pvVpMobBtn?.addEventListener('click', () => { previewViewport = 'mobile'; syncPreviewButtons(); updatePreviewScale(); });
        pvRefreshBtn?.addEventListener('click', reloadPreview);

        function esc(str) {
          return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
        }

        function openModal(id) {
          const el = document.getElementById(id);
          if (!el) return;
          el.classList.add('open');
          el.setAttribute('aria-hidden', 'false');
        }

        function closeModal(id) {
          const el = document.getElementById(id);
          if (!el) return;
          el.classList.remove('open');
          el.setAttribute('aria-hidden', 'true');
        }

        function closeAllMenus() {
          document.querySelectorAll('.bc-menu-pop.open').forEach((m) => m.classList.remove('open'));
        }

        async function persistSectionsConfig() {
          orderStatusEl.textContent = 'Saving...';
          try {
            await window.bcOwnerFetch('/api/owner/home', 'POST', { __sectionsConfig: sections });
            orderStatusEl.textContent = 'Updated!';
            reloadPreview();
            setTimeout(() => { if (orderStatusEl.textContent === 'Updated!') orderStatusEl.textContent = ''; }, 1800);
          } catch (err) {
            orderStatusEl.textContent = 'Error: ' + err.message;
          }
        }

        function renderSectionLists() {
          const enabled = sections.filter((s) => s.enabled);
          const disabled = sections.filter((s) => !s.enabled);

          openAddBtn.disabled = disabled.length === 0;
          openAddBtn.title = disabled.length === 0 ? 'All sections are already on your Home page' : 'Add a section';

          if (!enabled.length) {
            activeListEl.innerHTML = '<div class="bc-muted" style="padding:1.5rem; border:1px dashed hsl(var(--border)); border-radius:var(--radius); text-align:center;">Your Home page has no sections yet. Click <strong>+ Add Section</strong> to get started.</div>';
          } else {
            activeListEl.innerHTML = enabled.map((s, idx) => {
              const meta = catById[s.type || s.id] || { name: s.id, layouts: [] };
              const layoutObj = (meta.layouts || []).find((l) => l.id === s.layout);
              const isFocused = s.id === focusedId;
              return \`
                <div data-sec-row="\${esc(s.id)}" style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; border:1px solid \${isFocused ? 'hsl(var(--primary))' : 'hsl(var(--border))'}; border-radius:var(--radius); background:\${isFocused ? 'hsl(var(--primary) / 0.05)' : 'hsl(var(--background))'}; cursor:pointer;">
                  <div style="display:flex; align-items:center; gap:0.65rem; min-width:0; flex:1;">
                    <span class="bc-badge">#\${idx + 1}</span>
                    <div style="min-width:0;">
                      <div style="font-weight:600; font-size:0.94rem;">\${esc(meta.name)}</div>
                      \${layoutObj ? \`<div class="bc-muted" style="font-size:0.78rem;">Layout: \${esc(layoutObj.name)}</div>\` : ''}
                    </div>
                  </div>
                  <div class="bc-row-actions" style="align-items:center; flex-shrink:0;">
                    <button type="button" class="bc-btn bc-btn-outline" data-sec-edit="\${esc(s.id)}">Edit</button>
                    <div class="bc-menu-wrap">
                      <button type="button" class="bc-btn bc-btn-ghost" data-sec-menu="\${esc(s.id)}" aria-label="More actions" style="padding:0.4rem 0.65rem; font-weight:700;">⋯</button>
                      <div class="bc-menu-pop" id="bc-menu-\${esc(s.id)}">
                        <button type="button" class="bc-menu-item" data-sec-up="\${esc(s.id)}" \${idx === 0 ? 'disabled' : ''}>Move Up</button>
                        <button type="button" class="bc-menu-item" data-sec-down="\${esc(s.id)}" \${idx === enabled.length - 1 ? 'disabled' : ''}>Move Down</button>
                        <button type="button" class="bc-menu-item bc-menu-item-danger" data-sec-remove="\${esc(s.id)}">Remove</button>
                      </div>
                    </div>
                  </div>
                </div>\`;
            }).join('');
          }

          if (!disabled.length) {
            availListEl.innerHTML = '<p class="bc-muted" style="margin:0;">All available sections are already added to your Home page.</p>';
          } else {
            availListEl.innerHTML = disabled.map((s) => {
              const meta = catById[s.type || s.id] || { name: s.id, description: '' };
              return \`
                <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; border:1px solid hsl(var(--border)); border-radius:var(--radius);">
                  <div style="min-width:0;">
                    <div style="font-weight:600; font-size:0.92rem;">\${esc(meta.name)}</div>
                    <div class="bc-muted" style="font-size:0.8rem;">\${esc(meta.description || '')}</div>
                  </div>
                  <button type="button" class="bc-btn bc-btn-primary" data-sec-add="\${esc(s.id)}" style="flex-shrink:0;">+ Add</button>
                </div>\`;
            }).join('');
          }
        }

        function imageSlotHtml(key, label, img, scopeAttr = 'data-img') {
          const url = img?.url || '';
          const alt = img?.alt || '';
          return \`
            <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.75rem;">
              <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.4rem; margin-bottom:0.45rem;">
                <strong style="font-size:0.84rem;">\${esc(label)}</strong>
                <div class="bc-row-actions">
                  <label class="bc-btn bc-btn-outline" style="cursor:pointer; padding:0.25rem 0.6rem; font-size:0.75rem;">Upload<input type="file" accept="image/*" \${scopeAttr}-upload="\${esc(key)}" style="display:none;" /></label>
                  <button type="button" class="bc-btn bc-btn-ghost" \${scopeAttr}-clear="\${esc(key)}" style="padding:0.25rem 0.6rem; font-size:0.75rem;">Remove</button>
                </div>
              </div>
              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                <input type="text" class="bc-input" \${scopeAttr}-url="\${esc(key)}" placeholder="Image URL or upload" value="\${esc(url)}" />
                <input type="text" class="bc-input" \${scopeAttr}-alt="\${esc(key)}" placeholder="Alt text" value="\${esc(alt)}" />
              </div>
            </div>\`;
        }

        function ensureListArray(secId, key) {
          if (!homeData[secId]) homeData[secId] = {};
          if (!Array.isArray(homeData[secId][key])) homeData[secId][key] = [];
          return homeData[secId][key];
        }

        function renderRepeaterAccordion(secId, key, title, addLabel, items, getItemSummary, renderItemFields) {
          return \`
            <details class="bc-accordion">
              <summary>
                <span>\${esc(title)} (\${items.length})</span>
                <span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Click to expand ▾</span>
              </summary>
              <div class="bc-accordion-body">
                <div style="display:flex; justify-content:flex-end;">
                  <button type="button" class="bc-btn bc-btn-outline" data-list-add="\${esc(key)}" style="padding:0.35rem 0.75rem; font-size:0.82rem;">\${esc(addLabel)}</button>
                </div>
                \${items.length === 0 ? '<p class="bc-muted" style="margin:0; font-size:0.85rem;">No items yet.</p>' : items.map((item, idx) => \`
                  <details class="bc-accordion" style="background:hsl(var(--background));">
                    <summary style="padding:0.6rem 0.75rem; font-size:0.85rem;">
                      <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">#\${idx + 1} — \${esc(getItemSummary(item, idx))}</span>
                      <span class="bc-muted" style="font-size:0.75rem; font-weight:400; flex-shrink:0;">Edit ▾</span>
                    </summary>
                    <div class="bc-accordion-body" style="padding:0.75rem;">
                      \${renderItemFields(item, idx)}
                      <div class="bc-row-actions" style="justify-content:flex-end; margin-top:0.25rem;">
                        <button type="button" class="bc-btn bc-btn-outline" style="padding:0.25rem 0.55rem; font-size:0.78rem;" data-list-up="\${esc(key)}:\${idx}" \${idx === 0 ? 'disabled' : ''}>Move Up</button>
                        <button type="button" class="bc-btn bc-btn-outline" style="padding:0.25rem 0.55rem; font-size:0.78rem;" data-list-down="\${esc(key)}:\${idx}" \${idx === items.length - 1 ? 'disabled' : ''}>Move Down</button>
                        <button type="button" class="bc-btn bc-btn-danger" style="padding:0.25rem 0.6rem; font-size:0.78rem;" data-list-del="\${esc(key)}:\${idx}">Delete</button>
                      </div>
                    </div>
                  </details>
                \`).join('')}
              </div>
            </details>\`;
        }

        function renderEditor() {
          if (!activeId) return;
          const secObj = sections.find((s) => s.id === activeId);
          const activeType = secObj?.type || activeId;
          const meta = catById[activeType] || { name: activeId, layouts: [] };
          const d = homeData[activeId] || homeData[activeType] || {};
          editTitleEl.textContent = 'Edit ' + meta.name;

          const layouts = meta.layouts || [];
          let html = layouts.length
            ? \`<label class="bc-label">
                <span>Section Layout</span>
                <select class="bc-select" id="bc-modal-sec-layout">
                  \${layouts.map((l) => \`<option value="\${esc(l.id)}" \${secObj?.layout === l.id ? 'selected' : ''}>\${esc(l.name)}</option>\`).join('')}
                </select>
              </label>\`
            : '';

          if (activeType === 'hero') {
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Subheading</span><textarea class="bc-textarea" rows="2" data-f="subheading">\${esc(d.subheading)}</textarea></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              <details class="bc-accordion">
                <summary><span>Button</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Click to expand ▾</span></summary>
                <div class="bc-accordion-body">
                  <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.65rem;">
                    <label class="bc-label"><span>Button Text</span><input class="bc-input" data-f="primaryCtaLabel" value="\${esc(d.primaryCtaLabel || 'Button')}" /></label>
                    <label class="bc-label"><span>Button Link</span><input class="bc-input" data-f="primaryCtaHref" value="\${esc(d.primaryCtaHref || '')}" /></label>
                  </div>
                </div>
              </details>
              <details class="bc-accordion">
                <summary><span>Hero Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">\${d.heroImage?.url ? 'Image set' : 'Optional'} ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('heroImage', 'Hero Feature Image', d.heroImage)}</div>
              </details>
            \`;
          } else if (activeType === 'about') {
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Short Intro (Lead)</span><textarea class="bc-textarea" rows="2" data-f="lead">\${esc(d.lead)}</textarea></label>
              <label class="bc-label"><span>Main Story</span><textarea class="bc-textarea" rows="4" data-f="body">\${esc(d.body)}</textarea></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              <details class="bc-accordion">
                <summary><span>Images</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">
                  \${imageSlotHtml('featureImage', 'Main Image', d.featureImage)}
                  \${imageSlotHtml('secondaryImage', 'Secondary Image', d.secondaryImage)}
                </div>
              </details>
            \`;
          } else if (activeType === 'images') {
            const items = ensureListArray('images', 'items');
            html += \`
              \${renderRepeaterAccordion('images', 'items', 'Images', '+ Add Image', items, (it) => it.image?.alt || 'Image', (it, idx) => \`
                \${imageSlotHtml('images:' + idx + ':image', 'Image', it.image, 'data-pimg')}
              \`)}
              <p class="bc-muted" style="margin:0; font-size:0.82rem;">This section is image-only. Add, remove, or reorder images above.</p>
            \`;
          } else if (activeType === 'text') {
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Short Intro (Lead)</span><textarea class="bc-textarea" rows="2" data-f="lead">\${esc(d.lead)}</textarea></label>
              <label class="bc-label"><span>Body Text</span><textarea class="bc-textarea" rows="4" data-f="body">\${esc(d.body)}</textarea></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
            \`;
          } else if (activeType === 'cta-banner') {
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-f="description">\${esc(d.description)}</textarea></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
                            <details class="bc-accordion">
                <summary><span>Banner Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">\${d.bannerImage?.url ? 'Image set' : 'Optional'} ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('bannerImage', 'Banner Image', d.bannerImage)}</div>
              </details>
            \`;
          } else if (activeType === 'features') {
            const items = ensureListArray('features', 'items');
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-f="description">\${esc(d.description)}</textarea></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              \${renderRepeaterAccordion('features', 'items', 'Feature Cards', '+ Add Feature', items, (it) => it.title || 'Feature', (it, idx) => \`
                <label class="bc-label"><span>Title</span><input class="bc-input" data-item="items:\${idx}:title" value="\${esc(it.title)}" /></label>
                <label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-item="items:\${idx}:description">\${esc(it.description)}</textarea></label>
              \`)}
              <details class="bc-accordion">
                <summary><span>Showcase Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('showcaseImage', 'Showcase Image', d.showcaseImage)}</div>
              </details>
            \`;
          } else if (activeType === 'stats') {
            const items = ensureListArray('stats', 'metrics');
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              \${renderRepeaterAccordion('stats', 'metrics', 'Stats & Numbers', '+ Add Stat', items, (it) => (it.value || '') + ' — ' + (it.label || 'Stat'), (it, idx) => \`
                <div style="display:grid; grid-template-columns:1fr 2fr; gap:0.5rem;">
                  <label class="bc-label"><span>Number / Value</span><input class="bc-input" data-item="metrics:\${idx}:value" value="\${esc(it.value)}" /></label>
                  <label class="bc-label"><span>Label</span><input class="bc-input" data-item="metrics:\${idx}:label" value="\${esc(it.label)}" /></label>
                </div>
              \`)}
            \`;
          } else if (activeType === 'testimonials') {
              <details class="bc-accordion">
                <summary><span>Background Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('backgroundImage', 'Background Image', d.backgroundImage)}</div>
              </details>
            const items = ensureListArray('testimonials', 'quotes');
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              \${renderRepeaterAccordion('testimonials', 'quotes', 'Client Testimonials', '+ Add Testimonial', items, (it) => it.author || 'Quote', (it, idx) => \`
                <label class="bc-label"><span>Quote</span><textarea class="bc-textarea" rows="2" data-item="quotes:\${idx}:quote">\${esc(it.quote)}</textarea></label>
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                  <label class="bc-label"><span>Author Name</span><input class="bc-input" data-item="quotes:\${idx}:author" value="\${esc(it.author)}" /></label>
                  <label class="bc-label"><span>Role / Company</span><input class="bc-input" data-item="quotes:\${idx}:role" value="\${esc(it.role)}" /></label>
                </div>
              \`)}
            \`;
          } else if (activeType === 'team') {
              <details class="bc-accordion">
                <summary><span>Background Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('backgroundImage', 'Background Image', d.backgroundImage)}</div>
              </details>
            const items = ensureListArray('team', 'members');
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              \${renderRepeaterAccordion('team', 'members', 'Team Members', '+ Add Member', items, (it) => it.name || 'Team Member', (it, idx) => \`
                <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                  <label class="bc-label"><span>Name</span><input class="bc-input" data-item="members:\${idx}:name" value="\${esc(it.name)}" /></label>
                  <label class="bc-label"><span>Role / Job Title</span><input class="bc-input" data-item="members:\${idx}:role" value="\${esc(it.role)}" /></label>
                </div>
                <label class="bc-label"><span>Short Bio</span><textarea class="bc-textarea" rows="2" data-item="members:\${idx}:bio">\${esc(it.bio)}</textarea></label>
                \${imageSlotHtml('members:' + idx + ':portrait', 'Member Portrait', it.portrait, 'data-pimg')}
              \`)}
            \`;
          } else if (activeType === 'pricing') {
              <details class="bc-accordion">
                <summary><span>Background Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('backgroundImage', 'Background Image', d.backgroundImage)}</div>
              </details>
            const items = ensureListArray('pricing', 'tiers');
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-f="description">\${esc(d.description)}</textarea></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              \${renderRepeaterAccordion('pricing', 'tiers', 'Pricing Plans', '+ Add Plan', items, (it) => (it.name || 'Plan') + (it.price ? ' (' + it.price + ')' : ''), (it, idx) => \`
                <div style="display:grid; grid-template-columns:2fr 1fr 1fr; gap:0.5rem;">
                  <label class="bc-label"><span>Plan Name</span><input class="bc-input" data-item="tiers:\${idx}:name" value="\${esc(it.name)}" /></label>
                  <label class="bc-label"><span>Price</span><input class="bc-input" data-item="tiers:\${idx}:price" value="\${esc(it.price)}" /></label>
                  <label class="bc-label"><span>Period</span><input class="bc-input" data-item="tiers:\${idx}:period" value="\${esc(it.period)}" /></label>
                </div>
                <label class="bc-label"><span>Description</span><input class="bc-input" data-item="tiers:\${idx}:description" value="\${esc(it.description)}" /></label>
                <label class="bc-label"><span>Included Features (one per line)</span><textarea class="bc-textarea" rows="3" data-item-lines="tiers:\${idx}:features">\${esc((it.features || []).join('\\n'))}</textarea></label>
                <label style="display:flex; align-items:center; gap:0.4rem; font-size:0.85rem; margin-top:0.25rem;">
                  <input type="checkbox" data-item-bool="tiers:\${idx}:featured" \${it.featured ? 'checked' : ''} /> Highlighted
                </label>
              \`)}
            \`;
          } else if (activeType === 'faq') {
              <details class="bc-accordion">
                <summary><span>Background Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('backgroundImage', 'Background Image', d.backgroundImage)}</div>
              </details>
            const items = ensureListArray('faq', 'items');
            html += \`
              <label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="\${esc(d.heading)}" /></label>
              <label class="bc-label"><span>Small Label (Eyebrow)</span><input class="bc-input" data-f="eyebrow" value="\${esc(d.eyebrow)}" /></label>
              \${renderRepeaterAccordion('faq', 'items', 'Questions & Answers', '+ Add Question', items, (it) => it.question || 'Question', (it, idx) => \`
                <label class="bc-label"><span>Question</span><input class="bc-input" data-item="items:\${idx}:question" value="\${esc(it.question)}" /></label>
                <label class="bc-label"><span>Answer</span><textarea class="bc-textarea" rows="2" data-item="items:\${idx}:answer">\${esc(it.answer)}</textarea></label>
              \`)}
            \`;
          }

          editorEl.innerHTML = html;
              <details class="bc-accordion">
                <summary><span>Background Image</span><span class="bc-muted" style="font-size:0.78rem; font-weight:400;">Optional ▾</span></summary>
                <div class="bc-accordion-body">\${imageSlotHtml('backgroundImage', 'Background Image', d.backgroundImage)}</div>
              </details>
          wireEditorInputs();
        }

        function collectActiveSection() {
          if (!activeId) return {};
          const layoutSel = document.getElementById('bc-modal-sec-layout');
          if (layoutSel) {
            const sec = sections.find((s) => s.id === activeId);
            if (sec) sec.layout = layoutSel.value;
          }
          const next = { ...(homeData[activeId] || {}) };
          editorEl.querySelectorAll('[data-f]').forEach((el) => {
            next[el.dataset.f] = el.value;
          });
          editorEl.querySelectorAll('[data-img-url]').forEach((urlEl) => {
            const key = urlEl.dataset.imgUrl;
            const altEl = editorEl.querySelector('[data-img-alt="' + key + '"]');
            next[key] = { url: urlEl.value, alt: altEl ? altEl.value : '' };
          });
          editorEl.querySelectorAll('[data-item]').forEach((el) => {
            const [listKey, idxStr, field] = el.dataset.item.split(':');
            const idx = Number(idxStr);
            if (!Array.isArray(next[listKey])) next[listKey] = [];
            if (!next[listKey][idx]) next[listKey][idx] = {};
            next[listKey][idx][field] = el.value;
          });
          editorEl.querySelectorAll('[data-item-lines]').forEach((el) => {
            const [listKey, idxStr, field] = el.dataset.itemLines.split(':');
            const idx = Number(idxStr);
            if (!Array.isArray(next[listKey])) next[listKey] = [];
            if (!next[listKey][idx]) next[listKey][idx] = {};
            next[listKey][idx][field] = el.value.split(/\\r?\\n/).map((s) => s.trim()).filter(Boolean);
          });
          editorEl.querySelectorAll('[data-item-bool]').forEach((el) => {
            const [listKey, idxStr, field] = el.dataset.itemBool.split(':');
            const idx = Number(idxStr);
            if (!Array.isArray(next[listKey])) next[listKey] = [];
            if (!next[listKey][idx]) next[listKey][idx] = {};
            next[listKey][idx][field] = Boolean(el.checked);
          });
          editorEl.querySelectorAll('[data-pimg-url]').forEach((urlEl) => {
            const [listKey, idxStr, field] = urlEl.dataset.pimgUrl.split(':');
            const idx = Number(idxStr);
            const altEl = editorEl.querySelector('[data-pimg-alt="' + urlEl.dataset.pimgUrl + '"]');
            if (!Array.isArray(next[listKey])) next[listKey] = [];
            if (!next[listKey][idx]) next[listKey][idx] = {};
            next[listKey][idx][field] = { url: urlEl.value, alt: altEl ? altEl.value : '' };
          });
          homeData[activeId] = next;
          return next;
        }

        function createEmptyItem() {
          if (activeType === 'features') return { title: 'New Feature Title', description: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' };
          if (activeType === 'stats') return { value: '100+', label: 'New Stat Label' };
          if (activeType === 'testimonials') return { quote: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.', author: 'Client Name', role: 'Role / Company' };
          if (activeType === 'team') return { name: 'Team Member Name', role: 'Role / Job Title', bio: 'Lorem ipsum dolor sit amet.', portrait: { url: '', alt: '' } };
          if (activeType === 'pricing') return { name: 'New Plan', price: '$99', period: 'month', description: 'Lorem ipsum dolor sit amet.', features: ['Included Feature 1', 'Included Feature 2'], featured: false };
          if (activeType === 'faq') return { question: 'New Frequently Asked Question?', answer: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.' };
          if (activeType === 'images') return { image: { url: '', alt: '' } };
          return {};
        }

        function wireEditorInputs() {
          editorEl.querySelectorAll('[data-img-upload], [data-pimg-upload]').forEach((input) => {
            input.addEventListener('change', (e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              const isNested = input.hasAttribute('data-pimg-upload');
              const key = isNested ? input.getAttribute('data-pimg-upload') : input.getAttribute('data-img-upload');
              const attr = isNested ? 'data-pimg-url' : 'data-img-url';
              const r = new FileReader();
              r.onload = () => {
                const urlEl = editorEl.querySelector('[' + attr + '="' + key + '"]');
                if (urlEl) urlEl.value = r.result;
              };
              r.readAsDataURL(f);
            });
          });
          editorEl.querySelectorAll('[data-img-clear], [data-pimg-clear]').forEach((btn) => {
            btn.addEventListener('click', () => {
              const isNested = btn.hasAttribute('data-pimg-clear');
              const key = isNested ? btn.getAttribute('data-pimg-clear') : btn.getAttribute('data-img-clear');
              const urlAttr = isNested ? 'data-pimg-url' : 'data-img-url';
              const altAttr = isNested ? 'data-pimg-alt' : 'data-img-alt';
              const urlEl = editorEl.querySelector('[' + urlAttr + '="' + key + '"]');
              const altEl = editorEl.querySelector('[' + altAttr + '="' + key + '"]');
              if (urlEl) urlEl.value = '';
              if (altEl) altEl.value = '';
            });
          });
        }

        editorEl.addEventListener('click', (e) => {
          const addBtn = e.target.closest('[data-list-add]');
          if (addBtn) {
            collectActiveSection();
            const listKey = addBtn.dataset.listAdd;
            ensureListArray(activeId, listKey).push(createEmptyItem());
            renderEditor();
            const acc = editorEl.querySelector('details.bc-accordion');
            if (acc) acc.open = true;
            return;
          }
          const delBtn = e.target.closest('[data-list-del]');
          if (delBtn) {
            collectActiveSection();
            const [listKey, idxStr] = delBtn.dataset.listDel.split(':');
            ensureListArray(activeId, listKey).splice(Number(idxStr), 1);
            renderEditor();
            const acc = editorEl.querySelector('details.bc-accordion');
            if (acc) acc.open = true;
            return;
          }
          const upBtn = e.target.closest('[data-list-up]');
          if (upBtn) {
            collectActiveSection();
            const [listKey, idxStr] = upBtn.dataset.listUp.split(':');
            const idx = Number(idxStr);
            const arr = ensureListArray(activeId, listKey);
            if (idx > 0) [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
            renderEditor();
            const acc = editorEl.querySelector('details.bc-accordion');
            if (acc) acc.open = true;
            return;
          }
          const downBtn = e.target.closest('[data-list-down]');
          if (downBtn) {
            collectActiveSection();
            const [listKey, idxStr] = downBtn.dataset.listDown.split(':');
            const idx = Number(idxStr);
            const arr = ensureListArray(activeId, listKey);
            if (idx < arr.length - 1) [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
            renderEditor();
            const acc = editorEl.querySelector('details.bc-accordion');
            if (acc) acc.open = true;
          }
        });

        openAddBtn.addEventListener('click', () => {
          closeAllMenus();
          openModal('bc-home-add-modal');
        });

        document.addEventListener('click', (e) => {
          const closeBtn = e.target.closest('[data-close-modal]');
          if (closeBtn) {
            closeModal(closeBtn.dataset.closeModal);
            return;
          }
          if (e.target === addModalEl) closeModal('bc-home-add-modal');
          if (e.target === editModalEl) closeModal('bc-home-edit-modal');

          const menuBtn = e.target.closest('[data-sec-menu]');
          if (menuBtn) {
            const targetMenu = document.getElementById('bc-menu-' + menuBtn.dataset.secMenu);
            const wasOpen = targetMenu?.classList.contains('open');
            closeAllMenus();
            if (targetMenu && !wasOpen) targetMenu.classList.add('open');
            return;
          }
          if (!e.target.closest('.bc-menu-wrap')) {
            closeAllMenus();
          }
        });

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            closeAllMenus();
            closeModal('bc-home-add-modal');
            closeModal('bc-home-edit-modal');
          }
        });

        activeListEl.addEventListener('click', (e) => {
          const editBtn = e.target.closest('[data-sec-edit]');
          if (editBtn) {
            closeAllMenus();
            activeId = editBtn.dataset.secEdit;
            focusedId = activeId;
            statusEl.textContent = '';
            renderSectionLists();
            focusPreviewSection(activeId);
            renderEditor();
            openModal('bc-home-edit-modal');
            return;
          }
          const upBtn = e.target.closest('[data-sec-up]');
          if (upBtn) {
            closeAllMenus();
            const id = upBtn.dataset.secUp;
            const enabled = sections.filter((s) => s.enabled);
            const pos = enabled.findIndex((s) => s.id === id);
            if (pos > 0) {
              const prevId = enabled[pos - 1].id;
              const idxA = sections.findIndex((s) => s.id === id);
              const idxB = sections.findIndex((s) => s.id === prevId);
              [sections[idxA], sections[idxB]] = [sections[idxB], sections[idxA]];
              renderSectionLists();
              persistSectionsConfig();
            }
            return;
          }
          const downBtn = e.target.closest('[data-sec-down]');
          if (downBtn) {
            closeAllMenus();
            const id = downBtn.dataset.secDown;
            const enabled = sections.filter((s) => s.enabled);
            const pos = enabled.findIndex((s) => s.id === id);
            if (pos >= 0 && pos < enabled.length - 1) {
              const nextId = enabled[pos + 1].id;
              const idxA = sections.findIndex((s) => s.id === id);
              const idxB = sections.findIndex((s) => s.id === nextId);
              [sections[idxA], sections[idxB]] = [sections[idxB], sections[idxA]];
              renderSectionLists();
              persistSectionsConfig();
            }
            return;
          }
          const rmBtn = e.target.closest('[data-sec-remove]');
          if (rmBtn) {
            closeAllMenus();
            const id = rmBtn.dataset.secRemove;
            const item = sections.find((s) => s.id === id);
            if (item) item.enabled = false;
            if (focusedId === id) {
              focusedId = (sections.find((s) => s.enabled) || sections[0])?.id || 'hero';
            }
            renderSectionLists();
            persistSectionsConfig();
            return;
          }
          if (e.target.closest('[data-sec-menu]') || e.target.closest('.bc-menu-pop')) {
            return;
          }
          const row = e.target.closest('[data-sec-row]');
          if (row) {
            focusedId = row.dataset.secRow;
            renderSectionLists();
            focusPreviewSection(focusedId);
          }
        });

        availListEl.addEventListener('click', (e) => {
          const addBtn = e.target.closest('[data-sec-add]');
          if (!addBtn) return;
          const id = addBtn.dataset.secAdd;
          const idx = sections.findIndex((s) => s.id === id);
          if (idx >= 0) {
            sections[idx].enabled = true;
            const [item] = sections.splice(idx, 1);
            sections.push(item);
          }
          closeModal('bc-home-add-modal');
          focusedId = id;
          renderSectionLists();
          persistSectionsConfig();
          activeId = id;
          statusEl.textContent = '';
          renderEditor();
          openModal('bc-home-edit-modal');
        });

        document.getElementById('bc-home-editor-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          statusEl.textContent = 'Saving...';
          try {
            const sectionPayload = collectActiveSection();
            await window.bcOwnerFetch('/api/owner/home', 'POST', {
              [activeId]: sectionPayload,
              __sectionsConfig: sections
            });
            renderSectionLists();
            reloadPreview();
            statusEl.textContent = 'Saved!';
            setTimeout(() => closeModal('bc-home-edit-modal'), 350);
          } catch (err) {
            statusEl.textContent = 'Error: ' + err.message;
          }
        });

        renderSectionLists();
        syncPreviewButtons();
        updatePreviewScale();
        reloadPreview();
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  return `<div class="bc-panel"><h2>Home content has moved</h2><p class="bc-muted">Edit your home page text and images in <a class="bc-link" href="/manage/edit">Edit Website</a>.</p></div>`;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getHomeData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveHomeData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
