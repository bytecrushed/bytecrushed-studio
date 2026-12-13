import { getQuotesData, saveQuotesSettings, updateQuoteStatus } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  return renderOwnerPage({ ctx });
}

export function renderOwnerPage({ ctx }) {
  const { settings = {}, requests = [] } = getQuotesData(ctx);

  return `
    <!-- REQUESTS TAB -->
    <div data-op-tab-panel="requests">
      <div class="op-toolbar">
        <div class="op-toolbar-left">
          <div class="op-filter-pills" id="op-qt-filters">
            <button type="button" class="op-filter-pill active" data-qfilter="">All</button>
            <button type="button" class="op-filter-pill" data-qfilter="new">New</button>
            <button type="button" class="op-filter-pill" data-qfilter="quoted">Quoted</button>
            <button type="button" class="op-filter-pill" data-qfilter="accepted">Accepted</button>
          </div>
        </div>
        <div class="op-toolbar-right">
          <div class="op-search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            <input id="op-qt-search" class="bc-input" placeholder="Search leads..." />
          </div>
        </div>
      </div>
      <div id="bc-qreq-list"></div>
    </div>

    <!-- PRICING BUILDER TAB -->
    <div data-op-tab-panel="builder" style="display:none;">
      <div class="op-surface" style="display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;">
        <div>
          <div style="font-weight:600; font-size:14px;">Base Project Fee</div>
          <div class="bc-muted" style="font-size:12.5px;">Starting amount automatically included in every customer estimate.</div>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <div style="position:relative; width:140px;">
            <span style="position:absolute; left:11px; top:50%; transform:translateY(-50%); color:var(--op-fg-muted); font-weight:600;">$</span>
            <input type="number" id="op-qt-base" class="bc-input op-mono" value="${Number(settings.baseFee || 0)}" style="padding-left:26px;" />
          </div>
          <button type="button" id="op-qt-save-base" class="bc-btn bc-btn-primary bc-btn-sm">Save Base</button>
        </div>
      </div>

      <div class="op-toolbar">
        <div class="op-toolbar-left"><strong style="font-size:13.5px;">Selectable Add-On Options</strong></div>
        <div class="op-toolbar-right"><button type="button" id="bc-add-qopt" class="bc-btn bc-btn-primary bc-btn-sm">+ Add Option</button></div>
      </div>
      <div id="bc-qopt-list"></div>
    </div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let settings = ${JSON.stringify(settings)};
        let options = Array.isArray(settings.options) ? settings.options.slice() : [];
        let requests = ${JSON.stringify(requests)};
        let statusFilter = '';

        const topbar = window.bcMountTopbar({
          tabs: [
            { id: 'requests', label: 'Requests', count: requests.length },
            { id: 'builder', label: 'Pricing Builder', count: options.length }
          ],
          actionsHtml:
            '<button type="button" id="op-qt-page-btn" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('settings') + '<span>Page Copy</span></button>' +
            '<button type="button" id="op-qt-new-opt-top" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Add Option</span></button>',
          mobileActionsHtml:
            '<button type="button" id="op-qt-page-mob" class="op-icon-btn" title="Page Copy">' + window.bcIcon('settings') + '</button>' +
            '<button type="button" id="op-qt-new-opt-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('plus') + '<span>Option</span></button>'
        });

        function tone(st) {
          if (st === 'accepted') return 'op-pill-success';
          if (st === 'quoted') return 'op-pill-info';
          return 'op-pill-warning';
        }

        function renderReqs() {
          topbar.updateCount('requests', requests.length);
          const el = document.getElementById('bc-qreq-list');
          const q = String(document.getElementById('op-qt-search').value || '').trim().toLowerCase();
          const filtered = requests.filter(function(r) {
            const st = r.status || 'new';
            if (statusFilter === 'new' && st !== 'new' && st !== 'pending') return false;
            else if (statusFilter && statusFilter !== 'new' && st !== statusFilter) return false;
            if (!q) return true;
            return [r.name, r.email, (r.selectedOptions || []).map(function(o) { return o.label; }).join(' ')].join(' ').toLowerCase().includes(q);
          });
          if (!filtered.length) {
            el.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('quotes') + '</span><h3>No quote requests</h3><p>Interactive estimates submitted by visitors appear here.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + filtered.map(function(r) {
            const st = r.status || 'new';
            const opts = (r.selectedOptions || []).map(function(o) { return o.label; }).join(', ') || 'Base fee only';
            return '<div class="op-list-row" data-rid="' + esc(r.id) + '">' +
              '<span class="op-avatar">' + window.bcIcon('quotes') + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(r.name || 'Lead') + '</span><span class="bc-muted" style="font-size:12px; font-weight:400;">' + esc(r.email || '') + '</span></div>' +
                '<div class="op-row-sub">' + esc(opts) + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<strong class="op-mono" style="font-size:13.5px;">$' + Number(r.estimate || 0) + '</strong>' +
                '<span class="op-pill ' + tone(st) + '">' + esc(st.charAt(0).toUpperCase() + st.slice(1)) + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openRequestDetail(r) {
          if (!r) return;
          const st = r.status || 'new';
          const items = (r.selectedOptions || []);
          window.bcDrawer.open({
            title: 'Quote for ' + (r.name || 'Client'),
            subtitle: r.email || '',
            html:
              '<div class="op-surface" style="margin:0; padding:14px;">' +
                '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
                  '<span class="op-pill ' + tone(st) + '">' + esc(st.toUpperCase()) + '</span>' +
                  '<span class="op-mono" style="font-size:22px; font-weight:700;">$' + Number(r.estimate || 0) + '</span>' +
                '</div>' +
                '<div style="font-size:12px; font-weight:600; color:var(--op-fg-muted); text-transform:uppercase; margin-bottom:6px;">Selected Scope</div>' +
                (!items.length ? '<div style="font-size:13px;">Base package only</div>' : items.map(function(o) {
                  return '<div style="display:flex; justify-content:space-between; padding:6px 0; border-bottom:1px solid var(--op-border); font-size:13px;"><span>' + esc(o.label) + '</span><span class="op-mono">$' + Number(o.price || 0) + '</span></div>';
                }).join('')) +
                (r.notes ? '<div style="margin-top:10px; font-size:13px; white-space:pre-wrap;">' + esc(r.notes) + '</div>' : '') +
              '</div>',
            footerHtml:
              '<a href="mailto:' + esc(r.email || '') + '?subject=' + encodeURIComponent('Your Quote Estimate ($' + Number(r.estimate || 0) + ')') + '" class="bc-btn bc-btn-outline" style="margin-right:auto;">Email Lead</a>' +
              (st !== 'quoted' ? '<button type="button" class="bc-btn bc-btn-outline" id="op-qr-quoted">Mark Quoted</button>' : '') +
              (st !== 'accepted' ? '<button type="button" class="bc-btn bc-btn-primary" id="op-qr-accept">Mark Accepted</button>' : ''),
            onMount: function(body, foot) {
              async function setStatus(next) {
                const res = await window.bcOwnerFetch('/api/owner/quotes/status', 'POST', { id: r.id, status: next });
                const idx = requests.findIndex(function(x) { return x.id === r.id; });
                if (idx >= 0) requests[idx] = res.data || res;
                renderReqs();
                window.bcDrawer.close();
                window.bcToast('Marked as ' + next);
              }
              foot.querySelector('#op-qr-quoted')?.addEventListener('click', function() { setStatus('quoted'); });
              foot.querySelector('#op-qr-accept')?.addEventListener('click', function() { setStatus('accepted'); });
            }
          });
        }

        async function persistOptions() {
          const baseFee = Number(document.getElementById('op-qt-base').value || 0);
          await window.bcOwnerFetch('/api/owner/quotes', 'POST', { baseFee: baseFee, options: options });
          settings.baseFee = baseFee;
          settings.options = options;
          renderOpts();
        }

        function renderOpts() {
          topbar.updateCount('builder', options.length);
          const el = document.getElementById('bc-qopt-list');
          if (!options.length) {
            el.innerHTML = '<div class="op-surface op-empty"><h3>No options yet</h3><p>Add line-item choices customers can toggle in your quote calculator.</p></div>';
            return;
          }
          el.innerHTML = '<div class="op-list">' + options.map(function(o, idx) {
            return '<div class="op-list-row" data-opt-idx="' + idx + '">' +
              '<span class="op-pill op-mono">#' + (idx + 1) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(o.label || 'Option') + '</span></div>' +
                '<div class="op-row-sub">' + esc(o.description || 'Tap to edit description or price') + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<strong class="op-mono">+$' + Number(o.price || 0) + '</strong>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openOptionDrawer(idx) {
          const existing = idx >= 0 ? options[idx] : null;
          window.bcDrawer.open({
            title: existing ? 'Edit Pricing Option' : 'New Pricing Option',
            html:
              '<label class="bc-label"><span>Option Name</span><input class="bc-input" id="op-qo-label" value="' + esc(existing?.label || '') + '" placeholder="e.g. Priority Turnaround" /></label>' +
              '<label class="bc-label"><span>Add-On Price ($)</span><input type="number" class="bc-input op-mono" id="op-qo-price" value="' + (existing ? Number(existing.price || 0) : 150) + '" /></label>' +
              '<label class="bc-label"><span>Short Description</span><textarea class="bc-textarea" rows="2" id="op-qo-desc">' + esc(existing?.description || '') + '</textarea></label>',
            footerHtml:
              (existing ? '<button type="button" class="bc-btn bc-btn-danger" id="op-qo-del" style="margin-right:auto;">Delete</button>' : '') +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-qo-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-qo-save">Save Option</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-qo-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-qo-del')?.addEventListener('click', async function() {
                options.splice(idx, 1);
                await persistOptions();
                window.bcDrawer.close();
                window.bcToast('Option removed');
              });
              foot.querySelector('#op-qo-save').addEventListener('click', async function() {
                const item = {
                  id: existing?.id || ('opt-' + Date.now()),
                  label: body.querySelector('#op-qo-label').value.trim() || 'Option',
                  price: Number(body.querySelector('#op-qo-price').value || 0),
                  description: body.querySelector('#op-qo-desc').value.trim()
                };
                if (idx >= 0) options[idx] = item;
                else options.push(item);
                await persistOptions();
                topbar.setTab('builder');
                window.bcDrawer.close();
                window.bcToast('Pricing option saved');
              });
            }
          });
        }

        function openPageCopyDrawer() {
          window.bcDrawer.open({
            title: 'Quote Estimator Page Copy',
            html:
              '<label class="bc-label"><span>Eyebrow</span><input class="bc-input" id="op-qp-eyebrow" value="' + esc(settings.eyebrow || '') + '" /></label>' +
              '<label class="bc-label"><span>Heading</span><input class="bc-input" id="op-qp-heading" value="' + esc(settings.heading || '') + '" /></label>' +
              '<label class="bc-label"><span>Description</span><textarea class="bc-textarea" rows="3" id="op-qp-desc">' + esc(settings.description || '') + '</textarea></label>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-qp-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-qp-save">Save Copy</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-qp-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-qp-save').addEventListener('click', async function() {
                const next = {
                  eyebrow: body.querySelector('#op-qp-eyebrow').value,
                  heading: body.querySelector('#op-qp-heading').value,
                  description: body.querySelector('#op-qp-desc').value
                };
                await window.bcOwnerFetch('/api/owner/quotes', 'POST', next);
                settings = Object.assign({}, settings, next);
                window.bcDrawer.close();
                window.bcToast('Page copy saved');
              });
            }
          });
        }

        document.getElementById('op-qt-save-base').addEventListener('click', async function() {
          await persistOptions();
          window.bcToast('Base fee updated');
        });
        document.getElementById('bc-add-qopt').addEventListener('click', function() { openOptionDrawer(-1); });
        document.getElementById('op-qt-new-opt-top')?.addEventListener('click', function() { openOptionDrawer(-1); });
        document.getElementById('op-qt-new-opt-mob')?.addEventListener('click', function() { openOptionDrawer(-1); });
        document.getElementById('op-qt-page-btn')?.addEventListener('click', openPageCopyDrawer);
        document.getElementById('op-qt-page-mob')?.addEventListener('click', openPageCopyDrawer);

        document.getElementById('op-qt-search').addEventListener('input', renderReqs);
        document.getElementById('op-qt-filters').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-qfilter]');
          if (!btn) return;
          statusFilter = btn.getAttribute('data-qfilter');
          document.querySelectorAll('[data-qfilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderReqs();
        });
        document.getElementById('bc-qreq-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-rid]');
          if (!row) return;
          openRequestDetail(requests.find(function(r) { return r.id === row.getAttribute('data-rid'); }));
        });
        document.getElementById('bc-qopt-list').addEventListener('click', function(e) {
          const row = e.target.closest('[data-opt-idx]');
          if (!row) return;
          openOptionDrawer(Number(row.getAttribute('data-opt-idx')));
        });

        renderReqs();
        renderOpts();
      });
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getQuotesData(ctx);
  if (req.method === 'POST' && parts[3] === 'status') {
    return { ok: true, data: updateQuoteStatus(ctx, body.id, body.status) };
  }
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveQuotesSettings(ctx, body) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
