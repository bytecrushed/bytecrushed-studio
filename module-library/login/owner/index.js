import {
  deleteUser,
  getLoginSettings,
  listUsers,
  saveLoginSettings,
  toggleUserActive,
  verifyUserManually
} from '../shared/service.js';

export function renderEditPage({ ctx }) {
  return renderOwnerPage({ ctx });
}

export function renderOwnerPage({ ctx }) {
  const users = listUsers(ctx);
  const settings = getLoginSettings(ctx);
  const emailConfigured = typeof ctx.isEmailConfigured === 'function' ? ctx.isEmailConfigured() : false;

  return `
    <div class="op-toolbar">
      <div class="op-toolbar-left">
        <div class="op-filter-pills" id="op-usr-pills">
          <button type="button" class="op-filter-pill active" data-ufilter="">All Members</button>
          <button type="button" class="op-filter-pill" data-ufilter="active">Active</button>
          <button type="button" class="op-filter-pill" data-ufilter="unverified">Unverified</button>
          <button type="button" class="op-filter-pill" data-ufilter="disabled">Disabled</button>
        </div>
      </div>
      <div class="op-toolbar-right">
        <div class="op-search-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          <input id="op-usr-search" class="bc-input" placeholder="Search name or email..." />
        </div>
      </div>
    </div>

    <div id="bc-users-list"></div>

    <script>
      document.addEventListener('DOMContentLoaded', function() {
        const esc = window.bcEscapeHtml;
        let users = ${JSON.stringify(users)};
        let settings = ${JSON.stringify(settings)};
        const emailConfigured = ${JSON.stringify(emailConfigured)};
        let filter = '';
        const listEl = document.getElementById('bc-users-list');

        window.bcMountTopbar({
          actionsHtml:
            '<span class="op-pill ' + (emailConfigured ? 'op-pill-success' : '') + '">' + (emailConfigured ? 'Resend Email Active' : 'Auto-Verify Signups') + '</span>' +
            '<button type="button" id="op-auth-policy-btn" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('shield') + '<span>Access Policy</span></button>',
          mobileActionsHtml:
            '<button type="button" id="op-auth-policy-mob" class="bc-btn bc-btn-primary bc-btn-sm">' + window.bcIcon('shield') + '<span>Policy</span></button>'
        });

        function renderUsers() {
          const q = String(document.getElementById('op-usr-search').value || '').trim().toLowerCase();
          const filtered = users.filter(function(u) {
            if (filter === 'active' && !u.active) return false;
            if (filter === 'unverified' && u.email_verified) return false;
            if (filter === 'disabled' && u.active) return false;
            if (!q) return true;
            return [u.name, u.email, u.role].join(' ').toLowerCase().includes(q);
          });

          if (!filtered.length) {
            listEl.innerHTML = '<div class="op-surface op-empty"><span class="op-empty-icon">' + window.bcIcon('login') + '</span><h3>No members in this view</h3><p>Registered accounts stored in your site database appear here.</p></div>';
            return;
          }

          listEl.innerHTML = '<div class="op-list">' + filtered.map(function(u) {
            const initials = String(u.name || u.email || 'M').trim().slice(0, 2).toUpperCase();
            return '<div class="op-list-row" data-uid="' + u.id + '">' +
              '<span class="op-avatar op-avatar-round">' + esc(initials) + '</span>' +
              '<div class="op-row-main">' +
                '<div class="op-row-title"><span class="op-row-title-text">' + esc(u.name || 'Member') + '</span></div>' +
                '<div class="op-row-sub">' + esc(u.email || '') + '</div>' +
              '</div>' +
              '<div class="op-row-end">' +
                (!u.email_verified ? '<span class="op-pill op-pill-warning">Unverified</span>' : '<span class="op-pill op-pill-success">Verified</span>') +
                (!u.active ? '<span class="op-pill op-pill-danger">Disabled</span>' : '') +
                window.bcIcon('chevronRight', 'op-row-chevron') +
              '</div>' +
            '</div>';
          }).join('') + '</div>';
        }

        function openMemberDrawer(u) {
          if (!u) return;
          window.bcDrawer.open({
            title: u.name || 'Member Account',
            subtitle: u.email || '',
            html:
              '<div class="op-surface" style="margin:0; padding:14px; display:flex; flex-direction:column; gap:8px;">' +
                '<div style="display:flex; justify-content:space-between;"><span>Role</span><span class="op-pill">' + esc(u.role || 'member') + '</span></div>' +
                '<div style="display:flex; justify-content:space-between;"><span>Verification</span><span class="op-pill ' + (u.email_verified ? 'op-pill-success' : 'op-pill-warning') + '">' + (u.email_verified ? 'Email Verified' : 'Unverified') + '</span></div>' +
                '<div style="display:flex; justify-content:space-between;"><span>Account Status</span><span class="op-pill ' + (u.active ? 'op-pill-success' : 'op-pill-danger') + '">' + (u.active ? 'Active' : 'Disabled') + '</span></div>' +
              '</div>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-danger" id="op-u-del" style="margin-right:auto;">Delete</button>' +
              '<button type="button" class="bc-btn bc-btn-outline" id="op-u-toggle">' + (u.active ? 'Disable Sign-In' : 'Enable Sign-In') + '</button>' +
              (!u.email_verified ? '<button type="button" class="bc-btn bc-btn-primary" id="op-u-verify">Verify Email</button>' : ''),
            onMount: function(body, foot) {
              foot.querySelector('#op-u-verify')?.addEventListener('click', async function() {
                const res = await window.bcOwnerFetch('/api/owner/login/verify-user', 'POST', { id: Number(u.id) });
                const saved = res.data || res;
                const idx = users.findIndex(function(x) { return x.id === saved.id; });
                if (idx >= 0) users[idx] = saved;
                renderUsers();
                window.bcDrawer.close();
                window.bcToast('Member verified');
              });
              foot.querySelector('#op-u-toggle').addEventListener('click', async function() {
                const res = await window.bcOwnerFetch('/api/owner/login/toggle', 'POST', { id: Number(u.id), active: !u.active });
                const saved = res.data || res;
                const idx = users.findIndex(function(x) { return x.id === saved.id; });
                if (idx >= 0) users[idx] = saved;
                renderUsers();
                window.bcDrawer.close();
                window.bcToast(saved.active ? 'Account enabled' : 'Account disabled');
              });
              foot.querySelector('#op-u-del').addEventListener('click', async function() {
                const ok = await window.bcConfirm({ title: 'Delete Member Account?', message: 'Permanently delete ' + (u.email || u.name) + '?', confirmText: 'Delete Account', danger: true });
                if (!ok) return;
                await window.bcOwnerFetch('/api/owner/login/' + encodeURIComponent(u.id), 'DELETE');
                users = users.filter(function(x) { return x.id !== Number(u.id); });
                renderUsers();
                window.bcDrawer.close();
                window.bcToast('Account deleted');
              });
            }
          });
        }

        function openPolicyDrawer() {
          window.bcDrawer.open({
            title: 'Sign-In & Access Policy',
            subtitle: emailConfigured ? 'Resend transactional email is active' : 'No Resend key configured — email steps auto-pass',
            html:
              '<div class="op-switch-row">' +
                '<div class="op-switch-copy"><span class="op-switch-title">Allow Public Registration</span><span class="op-switch-desc">Let visitors create new member accounts on /login.</span></div>' +
                '<label class="op-switch"><input type="checkbox" id="op-lp-reg" ' + (settings.allowRegistration !== false ? 'checked' : '') + ' /><span class="op-switch-track"></span></label>' +
              '</div>' +
              '<div class="op-switch-row">' +
                '<div class="op-switch-copy"><span class="op-switch-title">Require Email Verification</span><span class="op-switch-desc">Send verification link via Resend before first sign-in.</span></div>' +
                '<label class="op-switch"><input type="checkbox" id="op-lp-ver" ' + (settings.requireEmailVerification !== false ? 'checked' : '') + ' /><span class="op-switch-track"></span></label>' +
              '</div>' +
              '<div class="op-switch-row">' +
                '<div class="op-switch-copy"><span class="op-switch-title">Email Two-Factor Auth (2FA)</span><span class="op-switch-desc">Send a 6-digit verification code at sign-in when Resend is active.</span></div>' +
                '<label class="op-switch"><input type="checkbox" id="op-lp-2fa" ' + (settings.requireTwoFactor !== false ? 'checked' : '') + ' /><span class="op-switch-track"></span></label>' +
              '</div>' +
              '<label class="bc-label"><span>Page Eyebrow</span><input class="bc-input" id="op-lp-eye" value="' + esc(settings.eyebrow || '') + '" /></label>' +
              '<label class="bc-label"><span>Page Heading</span><input class="bc-input" id="op-lp-head" value="' + esc(settings.heading || '') + '" /></label>' +
              '<label class="bc-label"><span>Page Description</span><textarea class="bc-textarea" rows="2" id="op-lp-desc">' + esc(settings.description || '') + '</textarea></label>',
            footerHtml:
              '<button type="button" class="bc-btn bc-btn-outline" id="op-lp-cancel">Cancel</button>' +
              '<button type="button" class="bc-btn bc-btn-primary" id="op-lp-save">Save Policy</button>',
            onMount: function(body, foot) {
              foot.querySelector('#op-lp-cancel').addEventListener('click', function() { window.bcDrawer.close(); });
              foot.querySelector('#op-lp-save').addEventListener('click', async function() {
                const next = {
                  allowRegistration: body.querySelector('#op-lp-reg').checked,
                  requireEmailVerification: body.querySelector('#op-lp-ver').checked,
                  requireTwoFactor: body.querySelector('#op-lp-2fa').checked,
                  eyebrow: body.querySelector('#op-lp-eye').value,
                  heading: body.querySelector('#op-lp-head').value,
                  description: body.querySelector('#op-lp-desc').value
                };
                try {
                  await window.bcOwnerFetch('/api/owner/login', 'POST', next);
                  settings = Object.assign({}, settings, next);
                  window.bcDrawer.close();
                  window.bcToast('Access policy saved');
                } catch (err) { window.bcToast.error(err.message); }
              });
            }
          });
        }

        document.getElementById('op-auth-policy-btn')?.addEventListener('click', openPolicyDrawer);
        document.getElementById('op-auth-policy-mob')?.addEventListener('click', openPolicyDrawer);
        document.getElementById('op-usr-search').addEventListener('input', renderUsers);
        document.getElementById('op-usr-pills').addEventListener('click', function(e) {
          const btn = e.target.closest('[data-ufilter]');
          if (!btn) return;
          filter = btn.getAttribute('data-ufilter');
          document.querySelectorAll('[data-ufilter]').forEach(function(b) { b.classList.toggle('active', b === btn); });
          renderUsers();
        });
        listEl.addEventListener('click', function(e) {
          const row = e.target.closest('[data-uid]');
          if (!row) return;
          const id = Number(row.getAttribute('data-uid'));
          openMemberDrawer(users.find(function(u) { return u.id === id; }));
        });

        renderUsers();
      });
    </script>
  `;
}

export function handleApi({ req, parts, body, ctx }) {
  if (req.method === 'GET') return { settings: getLoginSettings(ctx), users: listUsers(ctx) };
  if (req.method === 'POST' && parts[3] === 'verify-user') return { ok: true, data: verifyUserManually(ctx, body.id) };
  if (req.method === 'POST' && parts[3] === 'toggle') return { ok: true, data: toggleUserActive(ctx, body.id, body.active) };
  if (req.method === 'POST' || req.method === 'PUT') return { ok: true, data: saveLoginSettings(ctx, body) };
  if (req.method === 'DELETE' && parts[3]) return { ok: true, data: deleteUser(ctx, parts[3]) };
  return { status: 405, data: { error: 'Method not allowed' } };
}
