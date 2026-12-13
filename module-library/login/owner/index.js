import {
  deleteUser,
  getLoginSettings,
  listUsers,
  saveLoginSettings,
  toggleUserActive,
  verifyUserManually
} from '../shared/service.js';

export function renderEditPage({ ctx }) {
  const settings = getLoginSettings(ctx);
  const esc = ctx.escapeHtml;

  return `
    <div class="bc-owner-header">
      <h1>Account Page Text &amp; Access</h1>
      <p class="bc-muted">Edit the sign-in page copy and registration policy. Registered accounts are managed on the Account feature page.</p>
    </div>

    <div class="bc-panel">
      <form id="bc-login-settings-form" class="bc-form">
        <div style="display:grid; grid-template-columns:1fr 2fr; gap:1rem;">
          <label class="bc-label"><span>Eyebrow</span><input type="text" name="eyebrow" class="bc-input" value="${esc(settings.eyebrow || '')}" /></label>
          <label class="bc-label"><span>Heading</span><input type="text" name="heading" class="bc-input" value="${esc(settings.heading || '')}" required /></label>
        </div>
        <label class="bc-label"><span>Description</span><textarea name="description" rows="2" class="bc-textarea">${esc(settings.description || '')}</textarea></label>
        <div style="display:flex; gap:1.5rem; flex-wrap:wrap;">
          <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="allowRegistration" ${settings.allowRegistration !== false ? 'checked' : ''} /> Allow Public Registration</label>
          <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="requireEmailVerification" ${settings.requireEmailVerification !== false ? 'checked' : ''} /> Require Email Verification (Resend)</label>
        </div>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Settings</button>
          <span id="bc-ls-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <script>
      (function() {
        document.getElementById('bc-login-settings-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await window.bcOwnerFetch('/api/owner/login', 'POST', {
            eyebrow: fd.get('eyebrow'),
            heading: fd.get('heading'),
            description: fd.get('description'),
            allowRegistration: fd.get('allowRegistration') === 'on',
            requireEmailVerification: fd.get('requireEmailVerification') === 'on'
          });
          document.getElementById('bc-ls-status').textContent = 'Saved!';
        });
      })();
    </script>
  `;
}

export function renderOwnerPage({ ctx }) {
  const users = listUsers(ctx);
  const settings = getLoginSettings(ctx);
  const emailConfigured = typeof ctx.isEmailConfigured === 'function' ? ctx.isEmailConfigured() : false;

  return `
    <div class="bc-owner-header">
      <h1>Registered Accounts</h1>
      <p class="bc-muted">
        Manage member accounts stored in SQLite (<code>data/site.db</code>). Page text and registration policy are managed in <a href="/manage/edit" class="bc-link">Edit Website</a>.
        <span class="bc-badge" style="margin-left:0.4rem;">${emailConfigured ? 'Resend Email Verification Active' : 'No Resend Key — Auto-Verifying Signups'}</span>
      </p>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Sign-in Policy</h2>
      <form id="bc-login-policy-form" class="bc-form">
        <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="allowRegistration" ${settings.allowRegistration !== false ? 'checked' : ''} /> Allow Public Registration</label>
        <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="requireEmailVerification" ${settings.requireEmailVerification !== false ? 'checked' : ''} /> Require Email Verification (Resend)</label>
        <label style="display:flex; align-items:center; gap:0.5rem;"><input type="checkbox" name="requireTwoFactor" ${settings.requireTwoFactor !== false ? 'checked' : ''} /> Require Email Two-Factor Authentication (2FA)</label>
        <p class="bc-muted" style="font-size:0.85rem; margin:0;">2FA sends a 6-digit code via Resend at sign-in. ${emailConfigured ? 'Resend is configured.' : 'Resend is not configured, so 2FA is currently skipped.'}</p>
        <div class="bc-form-actions">
          <button type="submit" class="bc-btn bc-btn-primary">Save Policy</button>
          <span id="bc-login-policy-status" class="bc-status-msg"></span>
        </div>
      </form>
    </div>

    <div class="bc-panel">
      <h2 style="margin-top:0;">Registered Accounts (${users.length})</h2>
      <div id="bc-users-list"></div>
    </div>

    <script>
      (function() {
        let users = ${JSON.stringify(users)};
        const listEl = document.getElementById('bc-users-list');

        function renderUsers() {
          if (!users.length) { listEl.innerHTML = '<p class="bc-muted">No registered users yet.</p>'; return; }
          listEl.innerHTML = users.map((u) => \`
            <div style="border:1px solid hsl(var(--border)); border-radius:var(--radius); padding:0.85rem 1rem; margin-bottom:0.65rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
              <div>
                <strong>\${u.name}</strong> &lt;\${u.email}&gt;
                <span class="bc-badge">\${u.role}</span>
                <span class="bc-badge">\${u.email_verified ? 'Verified' : 'Unverified'}</span>
                <span class="bc-badge">\${u.active ? 'Active' : 'Disabled'}</span>
              </div>
              <div class="bc-row-actions">
                \${!u.email_verified ? '<button type="button" class="bc-btn bc-btn-primary" data-verify="' + u.id + '">Verify</button>' : ''}
                <button type="button" class="bc-btn bc-btn-outline" data-toggle="\${u.id}" data-active="\${u.active ? 0 : 1}">\${u.active ? 'Disable' : 'Enable'}</button>
                <button type="button" class="bc-btn bc-btn-danger" data-del="\${u.id}">Delete</button>
              </div>
            </div>
          \`).join('');
        }

        listEl.addEventListener('click', async (e) => {
          if (e.target.dataset.verify) {
            const res = await window.bcOwnerFetch('/api/owner/login/verify-user', 'POST', { id: Number(e.target.dataset.verify) });
            const saved = res.data || res;
            const idx = users.findIndex((u) => u.id === saved.id);
            if (idx >= 0) users[idx] = saved;
            renderUsers();
          }
          if (e.target.dataset.toggle) {
            const res = await window.bcOwnerFetch('/api/owner/login/toggle', 'POST', { id: Number(e.target.dataset.toggle), active: Number(e.target.dataset.active) === 1 });
            const saved = res.data || res;
            const idx = users.findIndex((u) => u.id === saved.id);
            if (idx >= 0) users[idx] = saved;
            renderUsers();
          }
          if (e.target.dataset.del) {
            await window.bcOwnerFetch('/api/owner/login/' + encodeURIComponent(e.target.dataset.del), 'DELETE');
            users = users.filter((u) => u.id !== Number(e.target.dataset.del));
            renderUsers();
          }
        });

        document.getElementById('bc-login-policy-form').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await window.bcOwnerFetch('/api/owner/login', 'POST', {
              allowRegistration: fd.get('allowRegistration') === 'on',
              requireEmailVerification: fd.get('requireEmailVerification') === 'on',
              requireTwoFactor: fd.get('requireTwoFactor') === 'on'
            });
            document.getElementById('bc-login-policy-status').textContent = 'Saved!';
          } catch (err) {
            document.getElementById('bc-login-policy-status').textContent = err.message || 'Save failed';
          }
        });

        renderUsers();
      })();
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
