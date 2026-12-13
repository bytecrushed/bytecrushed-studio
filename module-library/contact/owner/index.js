import { deleteSubmission, getContactData, updateContactSettings } from '../shared/service.js';

export function renderEditPage({ ctx }) {
  return renderOwnerPage({ ctx });
}

export function renderOwnerPage({ ctx }) {
  const { settings = {}, submissions = [] } = getContactData(ctx);
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : {};

  return `
    <div class="op-toolbar">
      <div class="op-toolbar-left">
        <div class="op-search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="op-ct-search" class="bc-input" placeholder="Search sender, subject, or message..." />
        </div>
      </div>
      <div class="op-toolbar-right">
        <span class="bc-muted" id="op-ct-count" style="font-size:12.5px;"></span>
      </div>
    </div>

    <div class="op-split" id="op-ct-split">
      <div id="bc-submissions-list"></div>
      <div class="op-split-detail" id="op-ct-reader"></div>
    </div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let submissions = ${JSON.stringify(submissions)};
        let settings = ${JSON.stringify(settings)};
        const biz = ${JSON.stringify(biz)};
        let selectedId = submissions[0] ? submissions[0].id : null;

        const listEl = document.getElementById('bc-submissions-list');
        const readerEl = document.getElementById('op-ct-reader');
        const countEl = document.getElementById('op-ct-count');

        window.bcMountTopbar({
          actionsHtml:
            '<a href="/manage/settings?tab=contact" class="bc-btn bc-btn-outline bc-btn-sm">' + window.bcIcon('contact') + '<span>Business Details</span></a>' +
            '<button type="button" id="op-ct-settings-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('settings') + '<span>Form &amp; Page</span></button>',
          mobileActionsHtml:
            '<button type="button" id="op-ct-settings-mob" class="op-icon-btn" title="Form &amp; Page Settings">' + window.bcIcon('settings') + '</button>'
        });

        function buildMessageHtml(s) {
          if (!s) {
            return '<div class="op-empty" style="padding:60px 20px;"><span class="op-empty-icon">' + window.bcIcon('contact') + '</span><h3>Select a message</h3><p>Choose an inquiry from the inbox to read and reply.</p></div>';
          }
          return (
            '<div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; padding-bottom:14px; border-bottom:1px solid var(--op-border);">' +
              '<div style="min-width:0;">' +
                '<h3 style="margin:0 0 4px; font-size:17px;">' + esc(s.subject || ('Inquiry from ' + (s.name || 'Visitor'))) + '</h3>' +
                '<div style="font-size:13px;"><strong>' + esc(s.name || 'Visitor') + '</strong> <span class="bc-muted">&lt;' + esc(s.email || '') + '&gt;</span></div>' +
                '<div class="bc-muted op-mono" style="font-size:11.5px; margin-top:3px;">' + (s.createdAt ? new Date(s.createdAt).toLocaleString() : '') + '</div>' +
              '</div>' +
              '<div class="bc-row-actions">' +
                '<a href="mailto:' + esc(s.email || '') + '?subject=' + encodeURIComponent('Re: ' + (s.subject || 'Your inquiry')) + '" class="bc-btn bc-btn-primary bc-btn-sm">Reply</a>' +
                '<button type="button" class="bc-btn bc-btn-danger bc-btn-sm" data-del-msg="' + esc(s.id) + '">' + window.bcIcon('trash') + '</button>' +
              '</div>' +
            '</div>' +
            '<div style="padding-top:16px; font-size:14px; line-height:1.65; white-space:pre-wrap; color:var(--op-fg);">' + esc(s.message || '') + '</div>'
          );
        }

        async function deleteMsg(id) {
          const ok = await window.bcConfirm({ title: 'Delete Inquiry?', message: 'Permanently delete this message from your inbox?', confirmText: 'Delete', danger: true });
          if (!ok) return;
          await window.bcOwnerFetch('/api/owner/contact/' + encodeURIComponent(id), 'DELETE');
          submissions = submissions.filter(function(s) { return s.id !== id; });
          if (selectedId === id) selectedId = submissions[0] ? submissions[0].id : null;
          window.bcDrawer.close();
          render();
          window.bcToast('Inquiry deleted');
        }

        function render() {
          countEl.textContent = submissions.length + ' inquir' + (submissions.length === 1 ? 'y' : 'ies');
          const q = String(document.getElementById('op-ct-search').value || '').trim().toLowerCase();
          const filtered = submissions.filter(function(s) {
            if (!q) return true;
            return [s.name, s.email, s.subject, s.message].join(' ').toLowerCase().includes(q);
          });

          if (!filtered.length) {
            listEl.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('inbox') + '</span><h3>Inbox is empty</h3><p>Messages submitted via your Contact form arrive here.</p></div>';
            readerEl.innerHTML = buildMessageHtml(null);
            return;
          }

          if (!filtered.some(function(s) { return s.id === selectedId; })) {
            selectedId = filtered[0].id;
          }

          listEl.innerHTML = '<div class="op-list">' + filtered.map(function(s) {
            const initials = String(s.name || 'V').trim().slice(0, 2).toUpperCase();
            const sel = s.id === selectedId ? ' selected' : '';
            const dateStr = s.createdAt ? new Date(s.createdAt).toLocaleDateString() : '';
            return '<div class="op-list-row' + sel + '" data-sid="' + esc(s.id) + '">' +
              '<span class="op-avatar op-avatar-round">' + esc(initials) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(s.name || 'Visitor') + '</span></div>' +
                '<div class="op-row-sub">' + esc(s.subject || s.message || '') + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                '<span class="bc-muted op-mono" style="font-size:11px;">' + esc(dateStr) + '</span>' +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';

          const current = submissions.find(function(s) { return s.id === selectedId; }) || null;
          readerEl.innerHTML = buildMessageHtml(current);
        }

        listEl.addEventListener('click', function(e) {
          const row = e.target.closest('[data-sid]');
          if (!row) return;
          selectedId = row.getAttribute('data-sid');
          render();
          const current = submissions.find(function(s) { return s.id === selectedId; });
          if (current && window.innerWidth < 960) {
            window.bcDrawer.open({
              title: current.subject || ('Message from ' + (current.name || 'Visitor')),
              subtitle: (current.name || '') + ' <' + (current.email || '') + '>',
              html: '<div style="font-size:14px; line-height:1.65; white-space:pre-wrap;">' + esc(current.message || '') + '</div>',
              footerHtml:
                '<button type="button" class="bc-btn bc-btn-danger" id="op-m-del" style="margin-right:auto;">Delete</button>' +
                '<a href="mailto:' + esc(current.email || '') + '?subject=' + encodeURIComponent('Re: ' + (current.subject || 'Your inquiry')) + '" class="bc-btn bc-btn-primary">Reply via Email</a>',
              onMount: function(body, foot) {
                foot.querySelector('#op-m-del').addEventListener('click', function() { deleteMsg(current.id); });
              }
            });
          }
        });

        readerEl.addEventListener('click', function(e) {
          const del = e.target.closest('[data-del-msg]');
          if (del) deleteMsg(del.getAttribute('data-del-msg'));
        });

        function openContactPageDrawer() {
          window.bcDrawer.open({
            size: 'lg',
            title: 'Contact Form & Page Settings',
            subtitle: 'Configure form labels, notification email, and image slots',
            html:
              '<div class="op-surface" style="margin:0; padding:12px; display:flex; justify-content:space-between; align-items:center; gap:8px;">' +
                '<div style="font-size:12.5px;"><strong>Public Email &amp; Phone:</strong> ' + esc(biz.contactEmail || settings.contactEmail || 'Not set') + '</div>' +
                '<a href="/manage/settings?tab=contact" class="bc-link" style="font-size:12px; white-space:nowrap;">Edit in Settings →</a>' +
              '</div>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Eyebrow Label</span><input class="bc-input" id="op-cs-eye" value="' + esc(settings.eyebrow || '') + '" /></label>' +
                '<label class="bc-label"><span>Page Heading</span><input class="bc-input" id="op-cs-head" value="' + esc(settings.heading || '') + '" /></label>' +
              '</div>' +
              '<label class="bc-label"><span>Intro Description</span><textarea class="bc-textarea" rows="2" id="op-cs-desc">' + esc(settings.description || '') + '</textarea></label>' +
              '<div class="op-grid-2">' +
                '<label class="bc-label"><span>Notification Email</span><input type="email" class="bc-input" id="op-cs-rec" value="' + esc(settings.recipientEmail || '') + '" /></label>' +
                '<label class="bc-label"><span>Submit Button Label</span><input class="bc-input" id="op-cs-btn" value="' + esc(settings.submitButtonLabel || 'Send Inquiry') + '" /></label>' +
              '</div>' +
              '<label class="bc-label"><span>Confirmation Message</span><input class="bc-input" id="op-cs-ok" value="' + esc(settings.successMessage || '') + '" /></label>' +
              '<div class="op-grid-2">' +
                window.bcRenderImageSlot({ id: 'op-cs-loc', label: 'Location Image', url: settings.locationImage?.url || '' }) +
                window.bcRenderImageSlot({ id: 'op-cs-sup', label: 'Supporting Image', url: settings.supportingImage?.url || '' }) +
              '</div>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-cs-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-cs-save">Save Changes</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-cs-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-cs-save').addEventListener('click', async function() {
                const next = {
                  eyebrow: body.querySelector('#op-cs-eye').value,
                  heading: body.querySelector('#op-cs-head').value,
                  description: body.querySelector('#op-cs-desc').value,
                  recipientEmail: body.querySelector('#op-cs-rec').value,
                  submitButtonLabel: body.querySelector('#op-cs-btn').value,
                  successMessage: body.querySelector('#op-cs-ok').value,
                  locationImage: { url: body.querySelector('#op-cs-loc').value },
                  supportingImage: { url: body.querySelector('#op-cs-sup').value }
                };
                try {
                  await window.bcOwnerFetch('/api/owner/contact', 'POST', next);
                  settings = Object.assign({}, settings, next);
                  window.bcDrawer.close();
                  window.bcToast('Contact settings saved');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        document.getElementById('op-ct-settings-btn')?.addEventListener('click', openContactPageDrawer);
        document.getElementById('op-ct-settings-mob')?.addEventListener('click', openContactPageDrawer);
        document.getElementById('op-ct-search').addEventListener('input', render);

        render();
      });
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return getContactData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    return { ok: true, data: updateContactSettings(ctx, body) };
  }
  if (req.method === 'DELETE' && parts[3]) {
    return { ok: true, data: deleteSubmission(ctx, parts[3]) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
