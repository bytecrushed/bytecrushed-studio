import { getHomeData, getHomeSectionsConfig, saveHomeData } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const data = getHomeData(ctx);
  const sections = getHomeSectionsConfig(ctx);
  const homeMod = ctx.getModule?.('home');
  const catalog = Array.isArray(homeMod?.manifest?.sectionCatalog) ? homeMod.manifest.sectionCatalog : [];

  return `
    <div style="display:grid; grid-template-columns:minmax(280px, 330px) minmax(0, 1fr); gap:16px; align-items:start;" id="op-home-studio-grid">
      <style>
        @media (max-width: 899px) {
          #op-home-studio-grid { grid-template-columns: 1fr !important; }
        }
      </style>

      <!-- Section Stack Rail -->
      <div class="op-card-flush">
        <div style="padding:12px 15px; border-bottom:1px solid var(--op-border); display:flex; align-items:center; justify-content:space-between; gap:8px; background:var(--op-bg-subtle);">
          <strong style="font-size:12.5px; text-transform:uppercase; letter-spacing:0.05em; color:var(--op-fg-muted);">Home Page Sections</strong>
          <button type="button" id="bc-home-open-add" class="bc-btn bc-btn-primary bc-btn-sm">+ Add Section</button>
        </div>
        <div id="bc-home-active-list"></div>
      </div>

      <!-- Tablet & Desktop Live Preview Stage -->
      <div class="op-tablet-desktop-only op-card-flush" style="padding:12px; display:flex; flex-direction:column; gap:10px;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div class="bc-inline-viewports">
            <button type="button" id="bc-pv-scope-full" class="bc-inline-viewport active">Full Page</button>
            <button type="button" id="bc-pv-scope-one" class="bc-inline-viewport">Focused Section</button>
          </div>
          <div style="display:flex; align-items:center; gap:6px;">
            <div class="bc-inline-viewports">
              <button type="button" class="bc-inline-viewport active" data-hvp="desktop">Desktop</button>
              <button type="button" class="bc-inline-viewport" data-hvp="tablet">Tablet</button>
              <button type="button" class="bc-inline-viewport" data-hvp="mobile">Mobile</button>
            </div>
            <button type="button" id="bc-pv-refresh" class="op-icon-btn op-icon-btn-bordered" title="Refresh preview">↻</button>
          </div>
        </div>
        <div id="bc-pv-box" style="position:relative; width:100%; height:clamp(420px, calc(100dvh - 170px), 780px); overflow:hidden; border:1px solid var(--op-border); border-radius:var(--op-radius); background:var(--op-bg-app);">
          <div style="position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding:10px;">
            <div id="bc-pv-frame-wrap" class="bc-inline-frame-stage">
              <iframe id="bc-pv-iframe" class="bc-inline-frame" title="Home Page Preview"></iframe>
            </div>
          </div>
          <div id="bc-pv-badge" class="bc-inline-frame-badge"></div>
        </div>
      </div>
    </div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const homeData = ${JSON.stringify(data || {})};
        let sections = ${JSON.stringify(sections)};
        const catalog = ${JSON.stringify(catalog)};
        const catById = {};
        catalog.forEach(function(c) { catById[c.id] = c; });
        const esc = window.bcEscapeHtml;

        let focusedId = ((sections.find(function(s) { return s.enabled; }) || sections[0]) || {}).id || 'hero';
        let previewViewport = 'desktop';
        let previewScope = 'full';
        let previewCtrl = null;

        const activeListEl = document.getElementById('bc-home-active-list');
        const openAddBtn = document.getElementById('bc-home-open-add');
        const pvBox = document.getElementById('bc-pv-box');
        const pvWrap = document.getElementById('bc-pv-frame-wrap');
        const pvIframe = document.getElementById('bc-pv-iframe');
        const pvBadge = document.getElementById('bc-pv-badge');

        window.bcMountTopbar({
          actionsHtml:
            '<a href="/manage/edit" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('chevronLeft') + '<span>Visual Canvas</span></a>' +
            '<a href="/" target="_blank" rel="noopener" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('external') + '<span>Live Home</span></a>',
          mobileActionsHtml:
            '<a href="/manage/edit" class="bc-btn bc-btn-outline bc-btn-sm">Pages</a>' +
            '<a href="/" target="_blank" rel="noopener" class="op-icon-btn" title="Preview Home">' + window.bcIcon('external') + '</a>'
        });

        function initPreview() {
          if (previewCtrl || !window.bcScaledPreview || !pvBox || window.innerWidth < 768) return;
          previewCtrl = window.bcScaledPreview.attach({
            container: pvBox,
            stage: pvWrap,
            frame: pvIframe,
            badge: pvBadge,
            viewport: previewViewport
          });
        }
        initPreview();
        window.addEventListener('resize', initPreview);

        function reloadPreview() {
          if (!pvIframe || window.innerWidth < 768) return;
          const prefix = window.bcSitePrefix || '';
          const secsParam = encodeURIComponent(JSON.stringify(sections));
          let url = prefix + '/manage/home/preview?sections=' + secsParam + '&t=' + Date.now();
          if (previewScope === 'only' && focusedId) url += '&onlySection=' + encodeURIComponent(focusedId);
          else if (focusedId) url += '&focus=' + encodeURIComponent(focusedId);
          pvIframe.src = url;
        }

        function focusPreview(secId) {
          focusedId = secId;
          if (previewScope === 'only') reloadPreview();
          else if (pvIframe && pvIframe.contentWindow) {
            try { pvIframe.contentWindow.postMessage({ type: 'bc-preview-focus', sectionId: secId }, '*'); } catch (_) {}
          }
        }

        document.getElementById('bc-pv-scope-full')?.addEventListener('click', function(e) {
          previewScope = 'full';
          e.currentTarget.classList.add('active');
          document.getElementById('bc-pv-scope-one')?.classList.remove('active');
          reloadPreview();
        });
        document.getElementById('bc-pv-scope-one')?.addEventListener('click', function(e) {
          previewScope = 'only';
          e.currentTarget.classList.add('active');
          document.getElementById('bc-pv-scope-full')?.classList.remove('active');
          reloadPreview();
        });
        document.querySelectorAll('[data-hvp]').forEach(function(btn) {
          btn.addEventListener('click', function() {
            previewViewport = btn.getAttribute('data-hvp');
            document.querySelectorAll('[data-hvp]').forEach(function(b) { b.classList.toggle('active', b === btn); });
            if (previewCtrl) previewCtrl.setViewport(previewViewport);
          });
        });
        document.getElementById('bc-pv-refresh')?.addEventListener('click', reloadPreview);

        async function persistOrder() {
          try {
            await window.bcOwnerFetch('/api/owner/home', 'POST', { __sectionsConfig: sections });
            reloadPreview();
            window.bcToast('Section order updated');
          } catch (err) {
            window.bcToast.error(err.message || 'Could not update sections');
          }
        }

        function renderActiveList() {
          const enabled = sections.filter(function(s) { return s.enabled; });
          const disabled = sections.filter(function(s) { return !s.enabled; });
          openAddBtn.disabled = disabled.length === 0;

          if (!enabled.length) {
            activeListEl.innerHTML = '<div class="op-empty" style="padding:28px 16px;"><h3>No active sections</h3><p>Tap "+ Add Section" to build your Home page.</p></div>';
            return;
          }

          activeListEl.innerHTML = enabled.map(function(s, idx) {
            const meta = catById[s.type || s.id] || { name: s.id, layouts: [] };
            const layoutObj = (meta.layouts || []).find(function(l) { return l.id === s.layout; });
            const sel = s.id === focusedId ? ' selected' : '';
            return '<div class="op-list-row' + sel + '" data-sec-row="' + esc(s.id) + '">' +
              '<span class="op-pill op-mono">#' + (idx + 1) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(meta.name) + '</span></div>' +
                (layoutObj ? '<div class="op-row-sub">' + esc(layoutObj.name) + '</div>' : '') +
              '</div>' +
              '<div class="op-row-end">' +
                '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-sec-edit="' + esc(s.id) + '">Edit</button>' +
                '<div class="bc-menu-wrap">' +
                  '<button type="button" class="op-icon-btn" data-sec-menu="' + esc(s.id) + '" aria-label="Section actions">' + window.bcIcon('more') + '</button>' +
                  '<div class="bc-menu-pop" id="bc-hmenu-' + esc(s.id) + '">' +
                    '<button type="button" class="bc-menu-item" data-sec-up="' + esc(s.id) + '" ' + (idx === 0 ? 'disabled' : '') + '>' + window.bcIcon('arrowUp') + '<span>Move Up</span></button>' +
                    '<button type="button" class="bc-menu-item" data-sec-down="' + esc(s.id) + '" ' + (idx === enabled.length - 1 ? 'disabled' : '') + '>' + window.bcIcon('arrowDown') + '<span>Move Down</span></button>' +
                    '<button type="button" class="bc-menu-item bc-menu-item-danger" data-sec-remove="' + esc(s.id) + '">' + window.bcIcon('trash') + '<span>Remove Section</span></button>' +
                  '</div>' +
                '</div>' +
              '</div>' +
            '</div>';
          }).join('');
        }

        function openAddCatalog() {
          const disabled = sections.filter(function(s) { return !s.enabled; });
          const html = !disabled.length
            ? '<p class="bc-muted">All available sections are already active on your Home page.</p>'
            : '<div class="op-list">' + disabled.map(function(s) {
                const meta = catById[s.type || s.id] || { name: s.id, description: '' };
                return '<div class="op-list-row" data-add-sec="' + esc(s.id) + '">' +
                  '<div class="op-row-main">' +
                    '<div class="op-row-title"><span class="op-row-title-text">' + esc(meta.name) + '</span></div>' +
                    '<div class="op-row-sub">' + esc(meta.description || '') + '</div>' +
                  '</div>' +
                  '<button type="button" class="bc-btn bc-btn-primary bc-btn-sm" data-add-sec="' + esc(s.id) + '">+ Add</button>' +
                '</div>';
              }).join('') + '</div>';

          window.bcDrawer.open({
            title: 'Add Section',
            subtitle: 'Choose a section block to append to your Home page',
            html: html,
            onMount: function(body) {
              body.addEventListener('click', function(e) {
                const btn = e.target.closest('[data-add-sec]');
                if (!btn) return;
                const id = btn.getAttribute('data-add-sec');
                const idx = sections.findIndex(function(s) { return s.id === id; });
                if (idx >= 0) {
                  sections[idx].enabled = true;
                  const item = sections.splice(idx, 1)[0];
                  sections.push(item);
                }
                focusedId = id;
                renderActiveList();
                persistOrder();
                openSectionDrawer(id);
              });
            }
          });
        }

        function ensureList(secId, key) {
          if (!homeData[secId]) homeData[secId] = {};
          if (!Array.isArray(homeData[secId][key])) homeData[secId][key] = [];
          return homeData[secId][key];
        }

        function defaultItemFor(type) {
          if (type === 'features') return { title: 'New Feature', description: 'Describe this capability clearly.' };
          if (type === 'stats') return { value: '100+', label: 'Metric Label' };
          if (type === 'testimonials') return { quote: 'A concise client endorsement.', author: 'Client Name', role: 'Company' };
          if (type === 'team') return { name: 'Team Member', role: 'Title', bio: 'Short biography.', portrait: { url: '', alt: '' } };
          if (type === 'pricing') return { name: 'Standard', price: '$99', period: 'month', description: 'Core plan details.', features: ['Feature one', 'Feature two'], featured: false };
          if (type === 'faq') return { question: 'Frequently asked question?', answer: 'Clear, helpful answer.' };
          if (type === 'images') return { image: { url: '', alt: '' } };
          return {};
        }

        function openSectionDrawer(secId) {
          const secObj = sections.find(function(s) { return s.id === secId; });
          if (!secObj) return;
          const activeType = secObj.type || secId;
          const meta = catById[activeType] || { name: secId, layouts: [] };

          function buildFieldsHtml() {
            const d = homeData[secId] || homeData[activeType] || {};
            const layouts = meta.layouts || [];
            let html = '';
            if (layouts.length) {
              html += '<label class="bc-label"><span>Visual Layout</span><select class="bc-select" id="hs-layout">' +
                layouts.map(function(l) {
                  return '<option value="' + esc(l.id) + '"' + (secObj.layout === l.id ? ' selected' : '') + '>' + esc(l.name) + '</option>';
                }).join('') +
              '</select></label>';
            }

            function renderRepeater(listKey, title, addText, items, summaryFn, fieldsFn) {
              return '<details class="bc-accordion" open>' +
                '<summary><span>' + esc(title) + ' (' + items.length + ')</span><button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-radd="' + esc(listKey) + '">' + esc(addText) + '</button></summary>' +
                '<div class="bc-accordion-body">' +
                  (!items.length ? '<p class="bc-muted" style="margin:0; font-size:12.5px;">No items yet.</p>' : items.map(function(it, idx) {
                    return '<details class="bc-accordion">' +
                      '<summary><span>#' + (idx + 1) + ' · ' + esc(summaryFn(it, idx)) + '</span><span class="bc-muted" style="font-size:11.5px;">Edit ▾</span></summary>' +
                      '<div class="bc-accordion-body">' +
                        fieldsFn(it, idx) +
                        '<div style="display:flex; justify-content:flex-end; gap:6px;">' +
                          '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-rup="' + esc(listKey) + ':' + idx + '" ' + (idx === 0 ? 'disabled' : '') + '>↑</button>' +
                          '<button type="button" class="bc-btn bc-btn-outline bc-btn-sm" data-rdown="' + esc(listKey) + ':' + idx + '" ' + (idx === items.length - 1 ? 'disabled' : '') + '>↓</button>' +
                          '<button type="button" class="bc-btn bc-btn-danger bc-btn-sm" data-rdel="' + esc(listKey) + ':' + idx + '">Remove</button>' +
                        '</div>' +
                      '</div>' +
                    '</details>';
                  }).join('')) +
                '</div>' +
              '</details>';
            }

            if (activeType === 'hero') {
              html +=
                '<label class="bc-label"><span>Eyebrow Label</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Hero Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                '<label class="bc-label"><span>Subheading</span><textarea class="bc-textarea" rows="2" data-f="subheading">' + esc(d.subheading || '') + '</textarea></label>' +
                '<div class="op-grid-2">' +
                  '<label class="bc-label"><span>Button Label</span><input class="bc-input" data-f="primaryCtaLabel" value="' + esc(d.primaryCtaLabel || '') + '" /></label>' +
                  '<label class="bc-label"><span>Button Link</span><input class="bc-input" data-f="primaryCtaHref" value="' + esc(d.primaryCtaHref || '') + '" /></label>' +
                '</div>' +
                window.bcRenderImageSlot({ id: 'hs-img-heroImage', label: 'Hero Image', url: d.heroImage?.url || '' });
            } else if (activeType === 'about') {
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                '<label class="bc-label"><span>Lead Copy</span><textarea class="bc-textarea" rows="2" data-f="lead">' + esc(d.lead || '') + '</textarea></label>' +
                '<label class="bc-label"><span>Body Story</span><textarea class="bc-textarea" rows="4" data-f="body">' + esc(d.body || '') + '</textarea></label>' +
                window.bcRenderImageSlot({ id: 'hs-img-featureImage', label: 'Lead Image', url: d.featureImage?.url || '' }) +
                window.bcRenderImageSlot({ id: 'hs-img-secondaryImage', label: 'Secondary Image', url: d.secondaryImage?.url || '' });
            } else if (activeType === 'images') {
              const items = ensureList(secId, 'items');
              html += renderRepeater('items', 'Showcase Images', '+ Add Image', items, function(it, i) { return it.image?.alt || ('Image ' + (i + 1)); }, function(it, idx) {
                return window.bcRenderImageSlot({ id: 'hs-pimg-items-' + idx + '-image', label: 'Showcase Photo', url: it.image?.url || '' });
              });
            } else if (activeType === 'text') {
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                '<label class="bc-label"><span>Lead</span><textarea class="bc-textarea" rows="2" data-f="lead">' + esc(d.lead || '') + '</textarea></label>' +
                '<label class="bc-label"><span>Body</span><textarea class="bc-textarea" rows="4" data-f="body">' + esc(d.body || '') + '</textarea></label>';
            } else if (activeType === 'cta-banner') {
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-f="description">' + esc(d.description || '') + '</textarea></label>' +
                window.bcRenderImageSlot({ id: 'hs-img-bannerImage', label: 'Banner Image', url: d.bannerImage?.url || '' });
            } else if (activeType === 'features') {
              const items = ensureList(secId, 'items');
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-f="description">' + esc(d.description || '') + '</textarea></label>' +
                renderRepeater('items', 'Feature Cards', '+ Add Card', items, function(it) { return it.title || 'Feature'; }, function(it, idx) {
                  return '<label class="bc-label"><span>Title</span><input class="bc-input" data-item="items:' + idx + ':title" value="' + esc(it.title || '') + '" /></label>' +
                    '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-item="items:' + idx + ':description">' + esc(it.description || '') + '</textarea></label>';
                }) +
                window.bcRenderImageSlot({ id: 'hs-img-showcaseImage', label: 'Showcase Image', url: d.showcaseImage?.url || '' });
            } else if (activeType === 'stats') {
              const items = ensureList(secId, 'metrics');
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                renderRepeater('metrics', 'Metrics', '+ Add Metric', items, function(it) { return (it.value || '') + ' ' + (it.label || ''); }, function(it, idx) {
                  return '<div class="op-grid-2">' +
                    '<label class="bc-label"><span>Value</span><input class="bc-input" data-item="metrics:' + idx + ':value" value="' + esc(it.value || '') + '" /></label>' +
                    '<label class="bc-label"><span>Label</span><input class="bc-input" data-item="metrics:' + idx + ':label" value="' + esc(it.label || '') + '" /></label>' +
                  '</div>';
                });
            } else if (activeType === 'testimonials') {
              const items = ensureList(secId, 'quotes');
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                renderRepeater('quotes', 'Testimonials', '+ Add Quote', items, function(it) { return it.author || 'Client'; }, function(it, idx) {
                  return '<label class="bc-label"><span>Quote</span><textarea class="bc-textarea" rows="2" data-item="quotes:' + idx + ':quote">' + esc(it.quote || '') + '</textarea></label>' +
                    '<div class="op-grid-2">' +
                      '<label class="bc-label"><span>Author</span><input class="bc-input" data-item="quotes:' + idx + ':author" value="' + esc(it.author || '') + '" /></label>' +
                      '<label class="bc-label"><span>Role / Company</span><input class="bc-input" data-item="quotes:' + idx + ':role" value="' + esc(it.role || '') + '" /></label>' +
                    '</div>';
                });
            } else if (activeType === 'team') {
              const items = ensureList(secId, 'members');
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                renderRepeater('members', 'Team Members', '+ Add Member', items, function(it) { return it.name || 'Member'; }, function(it, idx) {
                  return '<div class="op-grid-2">' +
                      '<label class="bc-label"><span>Name</span><input class="bc-input" data-item="members:' + idx + ':name" value="' + esc(it.name || '') + '" /></label>' +
                      '<label class="bc-label"><span>Role</span><input class="bc-input" data-item="members:' + idx + ':role" value="' + esc(it.role || '') + '" /></label>' +
                    '</div>' +
                    '<label class="bc-label"><span>Bio</span><textarea class="bc-textarea" rows="2" data-item="members:' + idx + ':bio">' + esc(it.bio || '') + '</textarea></label>' +
                    window.bcRenderImageSlot({ id: 'hs-pimg-members-' + idx + '-portrait', label: 'Portrait', url: it.portrait?.url || '', ratio: '1 / 1' });
                });
            } else if (activeType === 'pricing') {
              const items = ensureList(secId, 'tiers');
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="2" data-f="description">' + esc(d.description || '') + '</textarea></label>' +
                renderRepeater('tiers', 'Pricing Plans', '+ Add Plan', items, function(it) { return (it.name || 'Plan') + ' ' + (it.price || ''); }, function(it, idx) {
                  return '<div class="op-grid-3">' +
                      '<label class="bc-label"><span>Name</span><input class="bc-input" data-item="tiers:' + idx + ':name" value="' + esc(it.name || '') + '" /></label>' +
                      '<label class="bc-label"><span>Price</span><input class="bc-input" data-item="tiers:' + idx + ':price" value="' + esc(it.price || '') + '" /></label>' +
                      '<label class="bc-label"><span>Period</span><input class="bc-input" data-item="tiers:' + idx + ':period" value="' + esc(it.period || '') + '" /></label>' +
                    '</div>' +
                    '<label class="bc-label"><span>Summary</span><input class="bc-input" data-item="tiers:' + idx + ':description" value="' + esc(it.description || '') + '" /></label>' +
                    '<label class="bc-label"><span>Features (one per line)</span><textarea class="bc-textarea" rows="3" data-item-lines="tiers:' + idx + ':features">' + esc((it.features || []).join('\\n')) + '</textarea></label>' +
                    '<div class="op-switch-row"><div class="op-switch-copy"><span class="op-switch-title">Featured Tier</span></div><label class="op-switch"><input type="checkbox" data-item-bool="tiers:' + idx + ':featured" ' + (it.featured ? 'checked' : '') + ' /><span class="op-switch-track"></span></label></div>';
                });
            } else if (activeType === 'faq') {
              const items = ensureList(secId, 'items');
              html +=
                '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" data-f="eyebrow" value="' + esc(d.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Heading</span><input class="bc-input" data-f="heading" value="' + esc(d.heading || '') + '" /></label>' +
                renderRepeater('items', 'Questions & Answers', '+ Add Q&A', items, function(it) { return it.question || 'Question'; }, function(it, idx) {
                  return '<label class="bc-label"><span>Question</span><input class="bc-input" data-item="items:' + idx + ':question" value="' + esc(it.question || '') + '" /></label>' +
                    '<label class="bc-label"><span>Answer</span><textarea class="bc-textarea" rows="2" data-item="items:' + idx + ':answer">' + esc(it.answer || '') + '</textarea></label>';
                });
            }
            return html;
          }

          function collectFrom(body) {
            const layoutSel = body.querySelector('#hs-layout');
            if (layoutSel) secObj.layout = layoutSel.value;
            const next = Object.assign({}, homeData[secId] || {});
            body.querySelectorAll('[data-f]').forEach(function(el) {
              next[el.getAttribute('data-f')] = el.value;
            });
            body.querySelectorAll('input[id^="hs-img-"]').forEach(function(inp) {
              const key = inp.id.slice('hs-img-'.length);
              next[key] = { url: inp.value, alt: (next[key] && next[key].alt) || '' };
            });
            body.querySelectorAll('[data-item]').forEach(function(el) {
              const parts = el.getAttribute('data-item').split(':');
              const lk = parts[0], idx = Number(parts[1]), f = parts[2];
              if (!Array.isArray(next[lk])) next[lk] = [];
              if (!next[lk][idx]) next[lk][idx] = {};
              next[lk][idx][f] = el.value;
            });
            body.querySelectorAll('[data-item-lines]').forEach(function(el) {
              const parts = el.getAttribute('data-item-lines').split(':');
              const lk = parts[0], idx = Number(parts[1]), f = parts[2];
              if (!Array.isArray(next[lk])) next[lk] = [];
              if (!next[lk][idx]) next[lk][idx] = {};
              next[lk][idx][f] = el.value.split(/\\r?\\n/).map(function(s) { return s.trim(); }).filter(Boolean);
            });
            body.querySelectorAll('[data-item-bool]').forEach(function(el) {
              const parts = el.getAttribute('data-item-bool').split(':');
              const lk = parts[0], idx = Number(parts[1]), f = parts[2];
              if (!Array.isArray(next[lk])) next[lk] = [];
              if (!next[lk][idx]) next[lk][idx] = {};
              next[lk][idx][f] = Boolean(el.checked);
            });
            body.querySelectorAll('input[id^="hs-pimg-"]').forEach(function(inp) {
              const rest = inp.id.slice('hs-pimg-'.length).split('-');
              const lk = rest[0], idx = Number(rest[1]), f = rest.slice(2).join('-');
              if (!Array.isArray(next[lk])) next[lk] = [];
              if (!next[lk][idx]) next[lk][idx] = {};
              next[lk][idx][f] = { url: inp.value, alt: '' };
            });
            homeData[secId] = next;
            return next;
          }

          window.bcDrawer.open({
            size: 'lg',
            title: 'Edit ' + meta.name,
            subtitle: 'Configure layout, text, and visual media slots',
            html: buildFieldsHtml(),
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="hs-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="hs-save">Save Section</button>',
            onMount: function(body, foot) {
              function rerenderDrawer() {
                body.innerHTML = buildFieldsHtml();
                window.bcWireImageSlots(body);
              }
              body.addEventListener('click', function(e) {
                const add = e.target.closest('[data-radd]');
                if (add) {
                  e.preventDefault();
                  collectFrom(body);
                  ensureList(secId, add.getAttribute('data-radd')).push(defaultItemFor(activeType));
                  rerenderDrawer();
                  return;
                }
                const del = e.target.closest('[data-rdel]');
                if (del) {
                  collectFrom(body);
                  const [lk, idx] = del.getAttribute('data-rdel').split(':');
                  ensureList(secId, lk).splice(Number(idx), 1);
                  rerenderDrawer();
                  return;
                }
                const up = e.target.closest('[data-rup]');
                if (up) {
                  collectFrom(body);
                  const [lk, idxStr] = up.getAttribute('data-rup').split(':');
                  const idx = Number(idxStr), arr = ensureList(secId, lk);
                  if (idx > 0) { const t = arr[idx - 1]; arr[idx - 1] = arr[idx]; arr[idx] = t; }
                  rerenderDrawer();
                  return;
                }
                const dn = e.target.closest('[data-rdown]');
                if (dn) {
                  collectFrom(body);
                  const [lk, idxStr] = dn.getAttribute('data-rdown').split(':');
                  const idx = Number(idxStr), arr = ensureList(secId, lk);
                  if (idx < arr.length - 1) { const t = arr[idx + 1]; arr[idx + 1] = arr[idx]; arr[idx] = t; }
                  rerenderDrawer();
                }
              });

              foot.querySelector('#hs-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#hs-save').addEventListener('click', async function() {
                const saveBtn = foot.querySelector('#hs-save');
                saveBtn.disabled = true;
                try {
                  const payload = collectFrom(body);
                  await window.bcOwnerFetch('/api/owner/home', 'POST', {
                    [secId]: payload,
                    __sectionsConfig: sections
                  });
                  renderActiveList();
                  reloadPreview();
                  window.bcDrawer.close();
                  window.bcToast(meta.name + ' saved');
                } catch (err) {
                  window.bcToast.error(err.message || 'Save failed');
                  saveBtn.disabled = false;
                }
              });
            }
          });
        }

        openAddBtn.addEventListener('click', openAddCatalog);

        activeListEl.addEventListener('click', function(e) {
          const menuBtn = e.target.closest('[data-sec-menu]');
          if (menuBtn) {
            e.stopPropagation();
            const pop = document.getElementById('bc-hmenu-' + menuBtn.getAttribute('data-sec-menu'));
            const open = pop && pop.classList.contains('open');
            document.querySelectorAll('.bc-menu-pop.open').forEach(function(m) { m.classList.remove('open'); });
            if (pop && !open) pop.classList.add('open');
            return;
          }
          const editBtn = e.target.closest('[data-sec-edit]');
          if (editBtn) {
            e.stopPropagation();
            const id = editBtn.getAttribute('data-sec-edit');
            focusedId = id;
            renderActiveList();
            focusPreview(id);
            openSectionDrawer(id);
            return;
          }
          const upBtn = e.target.closest('[data-sec-up]');
          if (upBtn) {
            const id = upBtn.getAttribute('data-sec-up');
            const enabled = sections.filter(function(s) { return s.enabled; });
            const pos = enabled.findIndex(function(s) { return s.id === id; });
            if (pos > 0) {
              const prevId = enabled[pos - 1].id;
              const a = sections.findIndex(function(s) { return s.id === id; });
              const b = sections.findIndex(function(s) { return s.id === prevId; });
              const tmp = sections[a]; sections[a] = sections[b]; sections[b] = tmp;
              renderActiveList();
              persistOrder();
            }
            return;
          }
          const downBtn = e.target.closest('[data-sec-down]');
          if (downBtn) {
            const id = downBtn.getAttribute('data-sec-down');
            const enabled = sections.filter(function(s) { return s.enabled; });
            const pos = enabled.findIndex(function(s) { return s.id === id; });
            if (pos >= 0 && pos < enabled.length - 1) {
              const nextId = enabled[pos + 1].id;
              const a = sections.findIndex(function(s) { return s.id === id; });
              const b = sections.findIndex(function(s) { return s.id === nextId; });
              const tmp = sections[a]; sections[a] = sections[b]; sections[b] = tmp;
              renderActiveList();
              persistOrder();
            }
            return;
          }
          const rmBtn = e.target.closest('[data-sec-remove]');
          if (rmBtn) {
            const id = rmBtn.getAttribute('data-sec-remove');
            const item = sections.find(function(s) { return s.id === id; });
            if (item) item.enabled = false;
            if (focusedId === id) focusedId = ((sections.find(function(s) { return s.enabled; }) || sections[0]) || {}).id || 'hero';
            renderActiveList();
            persistOrder();
            return;
          }
          const row = e.target.closest('[data-sec-row]');
          if (row) {
            const id = row.getAttribute('data-sec-row');
            focusedId = id;
            renderActiveList();
            focusPreview(id);
            if (window.innerWidth < 768) openSectionDrawer(id);
          }
        });

        renderActiveList();
        reloadPreview();
      });
    </script>
  `;
}

export function renderOwnerPage() {
  return `<div class="op-surface"><h2>Home Sections</h2><p class="bc-muted">Manage Home page sections in <a class="bc-link" href="/manage/home">Home Section Studio</a>.</p></div>`;
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getHomeData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveHomeData(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
