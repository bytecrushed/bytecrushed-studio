import {
  beginLogin,
  getLoginSettings,
  getSessionUser,
  logoutSession,
  registerUser,
  resendTwoFactor,
  resendVerification,
  verifyEmailToken,
  verifyTwoFactor
} from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/login' || pathname === '/account' || pathname === '/verify-email';
}

function getInitials(name, email) {
  const src = String(name || email || 'U').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function renderHeaderAction({ req, ctx }) {
  const esc = ctx.escapeHtml;
  const user = req ? getSessionUser(ctx, req) : null;
  if (user) {
    const firstName = String(user.name || user.email || 'Account').trim().split(/\s+/)[0];
    const initials = getInitials(user.name, user.email);
    return `<button type="button" class="bc-header-icon-btn" data-bc-open-auth aria-label="Open Account Menu">
      <span class="bc-avatar-dot" aria-hidden="true">${esc(initials)}</span>
      <span class="bc-header-action-label">${esc(firstName)}</span>
    </button>`;
  }
  return `<button type="button" class="bc-header-icon-btn" data-bc-open-auth aria-label="Sign In">
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
    <span class="bc-header-action-label">Sign In</span>
  </button>`;
}

export function renderGlobalOverlay({ req, ctx }) {
  const esc = ctx.escapeHtml;
  const settings = getLoginSettings(ctx);
  const user = req ? getSessionUser(ctx, req) : null;
  const safeUser = user ? { name: user.name, email: user.email, role: user.role } : null;

  const bodyContent = user
    ? `
      <div style="display:flex; align-items:center; gap:0.85rem; margin-bottom:1.25rem;">
        <span class="bc-avatar-dot" style="width:42px; height:42px; font-size:0.95rem;">${esc(getInitials(user.name, user.email))}</span>
        <div style="min-width:0;">
          <div style="font-weight:700; font-size:1rem;">${esc(user.name)}</div>
          <div class="bc-muted" style="font-size:0.85rem; overflow:hidden; text-overflow:ellipsis;">${esc(user.email)}</div>
        </div>
      </div>
      <div class="bc-card" style="padding:1rem; display:flex; flex-direction:column; gap:0.5rem; margin-bottom:1.25rem;">
        <div style="display:flex; justify-content:space-between; font-size:0.875rem;">
          <span class="bc-muted">Status</span>
          <span class="bc-badge">${user.email_verified ? 'Verified' : 'Unverified'}</span>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:0.875rem;">
          <span class="bc-muted">Role</span>
          <span class="bc-badge">${esc(user.role || 'member')}</span>
        </div>
      </div>
      <div style="display:flex; flex-direction:column; gap:0.6rem;">
        <a href="/account" class="bc-btn bc-btn-outline" style="width:100%;" data-bc-close-auth>View Account Page</a>
        <button type="button" id="bc-drawer-logout" class="bc-btn bc-btn-primary" style="width:100%;">Sign Out</button>
      </div>`
    : `
      <p class="bc-muted" style="margin:0 0 1.25rem; font-size:0.9rem;">${esc(settings.description || 'Sign in or create an account.')}</p>
      <div style="display:flex; gap:0.5rem; margin-bottom:1.25rem;">
        <button type="button" id="bc-drawer-tab-in" class="bc-btn bc-btn-primary" style="flex:1;">Sign In</button>
        ${settings.allowRegistration !== false ? '<button type="button" id="bc-drawer-tab-reg" class="bc-btn bc-btn-outline" style="flex:1;">Create Account</button>' : ''}
      </div>
      <form id="bc-drawer-signin-form">
        <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" placeholder="Enter your email" required /></label>
        <label class="bc-label"><span>Password *</span><input type="password" name="password" class="bc-input" placeholder="Enter your password" required /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Sign In</button>
      </form>
      <form id="bc-drawer-register-form" style="display:none;">
        <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
        <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required /></label>
        <label class="bc-label"><span>Password (min 6 chars) *</span><input type="password" name="password" class="bc-input" required minlength="6" /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Create Account</button>
      </form>
      <form id="bc-drawer-2fa-form" style="display:none;">
        <p class="bc-muted" id="bc-drawer-2fa-info" style="font-size:0.85rem;"></p>
        <label class="bc-label"><span>6-digit code *</span><input type="text" name="code" class="bc-input" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Verify Code</button>
        <button type="button" id="bc-drawer-2fa-resend" class="bc-btn bc-btn-ghost" style="width:100%; margin-top:0.5rem;">Resend Code</button>
      </form>
      <div id="bc-drawer-auth-result" style="margin-top:0.85rem; font-size:0.875rem;"></div>
      <div id="bc-drawer-resend-wrap" style="display:none; margin-top:0.65rem;">
        <button type="button" id="bc-drawer-resend-btn" class="bc-btn bc-btn-outline" style="width:100%;">Resend Verification Email</button>
      </div>`;

  return `
    <div id="bc-auth-backdrop" class="bc-drawer-backdrop" data-bc-close-auth></div>
    <aside id="bc-auth-drawer" class="bc-drawer-panel" aria-label="Account" aria-hidden="true">
      <div class="bc-drawer-head">
        <h2>${user ? 'Your Account' : 'Sign In'}</h2>
        <button type="button" class="bc-drawer-close" data-bc-close-auth aria-label="Close Account Drawer">×</button>
      </div>
      <div class="bc-drawer-body">${bodyContent}</div>
    </aside>
    <script>
      window.bcCurrentUser = ${JSON.stringify(safeUser)};
      (function() {
        if (window.__bcAuthDrawerInit) return;
        window.__bcAuthDrawerInit = true;

        const drawer = document.getElementById('bc-auth-drawer');
        const backdrop = document.getElementById('bc-auth-backdrop');

        function openAuth() {
          if (window.bcStoreCart) window.bcStoreCart.close();
          drawer.classList.add('open');
          backdrop.classList.add('open');
          drawer.setAttribute('aria-hidden', 'false');
        }
        function closeAuth() {
          drawer.classList.remove('open');
          backdrop.classList.remove('open');
          drawer.setAttribute('aria-hidden', 'true');
        }

        window.bcAuthDrawer = { open: openAuth, close: closeAuth };

        document.addEventListener('click', (e) => {
          if (e.target.closest('[data-bc-open-auth]')) { openAuth(); return; }
          if (e.target.closest('[data-bc-close-auth]')) { closeAuth(); }
        });

        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape' && drawer.classList.contains('open')) closeAuth();
        });

        const logoutBtn = document.getElementById('bc-drawer-logout');
        if (logoutBtn) {
          logoutBtn.addEventListener('click', async () => {
            await fetch('/api/public/login/logout', { method: 'POST' });
            location.reload();
          });
        }

        const inForm = document.getElementById('bc-drawer-signin-form');
        const regForm = document.getElementById('bc-drawer-register-form');
        const tabIn = document.getElementById('bc-drawer-tab-in');
        const tabReg = document.getElementById('bc-drawer-tab-reg');
        const resEl = document.getElementById('bc-drawer-auth-result');
        const resendWrap = document.getElementById('bc-drawer-resend-wrap');
        const resendBtn = document.getElementById('bc-drawer-resend-btn');
        const twofaForm = document.getElementById('bc-drawer-2fa-form');
        const twofaInfo = document.getElementById('bc-drawer-2fa-info');
        const twofaResend = document.getElementById('bc-drawer-2fa-resend');
        let lastEmail = '';
        let challengeId = '';

        if (tabIn && tabReg && inForm && regForm) {
          tabReg.addEventListener('click', () => {
            inForm.style.display = 'none'; regForm.style.display = 'block';
            tabReg.className = 'bc-btn bc-btn-primary'; tabIn.className = 'bc-btn bc-btn-outline';
            resEl.textContent = ''; resendWrap.style.display = 'none';
          });
          tabIn.addEventListener('click', () => {
            regForm.style.display = 'none'; inForm.style.display = 'block';
            tabIn.className = 'bc-btn bc-btn-primary'; tabReg.className = 'bc-btn bc-btn-outline';
            resEl.textContent = ''; resendWrap.style.display = 'none';
          });
        }

        if (inForm) {
          inForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = Object.fromEntries(new FormData(e.target).entries());
            lastEmail = payload.email;
            try {
              const res = await fetch('/api/public/login/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              const out = await res.json();
              if (!res.ok) {
                if (out.code === 'EMAIL_UNVERIFIED' && resendWrap) resendWrap.style.display = 'block';
                throw new Error(out.error || 'Sign in failed');
              }
              if (out.requiresTwoFactor) {
                challengeId = out.challengeId;
                inForm.style.display = 'none';
                if (regForm) regForm.style.display = 'none';
                if (tabIn && tabIn.parentElement) tabIn.parentElement.style.display = 'none';
                if (resendWrap) resendWrap.style.display = 'none';
                if (twofaForm) twofaForm.style.display = 'block';
                if (twofaInfo) twofaInfo.textContent = 'We sent a 6-digit code to ' + (out.email || payload.email) + '.';
                return;
              }
              location.reload();
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });
        }

        if (regForm) {
          regForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = Object.fromEntries(new FormData(e.target).entries());
            lastEmail = payload.email;
            try {
              const res = await fetch('/api/public/login/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Registration failed');
              if (out.requiresVerification) {
                resEl.textContent = 'Account created! Please check your email for a verification link.';
                resEl.style.color = 'hsl(var(--primary))';
                if (resendWrap) resendWrap.style.display = 'block';
                e.target.reset();
              } else {
                location.reload();
              }
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });
        }

        if (resendBtn) {
          resendBtn.addEventListener('click', async () => {
            if (!lastEmail) return;
            const res = await fetch('/api/public/login/resend-verification', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: lastEmail })
            });
            const out = await res.json();
            resEl.textContent = res.ok ? 'Verification email sent!' : (out.error || 'Failed to resend');
            resEl.style.color = res.ok ? 'hsl(var(--primary))' : 'hsl(var(--destructive))';
          });
        }

        if (twofaForm) {
          twofaForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = Object.fromEntries(new FormData(e.target).entries());
            try {
              const res = await fetch('/api/public/login/verify-2fa', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ challengeId, code: payload.code })
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Verification failed');
              location.reload();
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });
          twofaResend.addEventListener('click', async () => {
            if (!challengeId) return;
            const res = await fetch('/api/public/login/resend-2fa', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ challengeId })
            });
            const out = await res.json();
            resEl.textContent = res.ok ? 'A new code has been sent.' : (out.error || 'Could not resend code');
            resEl.style.color = res.ok ? 'hsl(var(--primary))' : 'hsl(var(--destructive))';
          });
        }
      })();
    </script>`;
}

export function render({ req, pathname, reqUrl, ctx }) {
  const settings = getLoginSettings(ctx);
  const esc = ctx.escapeHtml;

  if (pathname === '/verify-email') {
    const token = reqUrl?.searchParams?.get('token') || '';
    return {
      title: 'Verify Email',
      html: `
        <section class="bc-section">
          <div class="bc-container" style="max-width:540px; text-align:center;">
            <span class="bc-muted" style="font-size:0.8rem; font-weight:600;">Email Verification</span>
            <h1 class="bc-h1" id="bc-verify-title">Verifying your email...</h1>
            <p class="bc-muted" id="bc-verify-msg">Please wait while we confirm your verification link.</p>
            <div id="bc-verify-actions" style="margin-top:1.5rem;"></div>
          </div>
        </section>
        <script>
          (async function() {
            const titleEl = document.getElementById('bc-verify-title');
            const msgEl = document.getElementById('bc-verify-msg');
            const actEl = document.getElementById('bc-verify-actions');
            try {
              const res = await fetch('/api/public/login/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ token: ${JSON.stringify(token)} })
              });
              const out = await res.json();
              if (!res.ok) throw new Error(out.error || 'Verification failed');
              titleEl.textContent = 'Email Verified!';
              msgEl.textContent = 'Your account is now active and you are signed in.';
              actEl.innerHTML = '<a href="/account" class="bc-btn bc-btn-primary">Go to My Account</a>';
            } catch (err) {
              titleEl.textContent = 'Verification Failed';
              msgEl.textContent = err.message;
              actEl.innerHTML = '<a href="/login" class="bc-btn bc-btn-outline">Back to Sign In</a>';
            }
          })();
        </script>`
    };
  }

  const user = getSessionUser(ctx, req);
  if (user) {
    return {
      title: 'My Account',
      html: `
        <section class="bc-section">
          <div class="bc-container" style="max-width:640px;">
            <span class="bc-muted" style="font-size:0.8rem; font-weight:600;">Signed In</span>
            <h1 class="bc-h1">Welcome, ${esc(user.name)}</h1>
            <div class="bc-card" style="margin-top:1.5rem;">
              <div style="display:grid; gap:0.75rem;">
                <div><strong>Email:</strong> ${esc(user.email)} <span class="bc-badge">${user.email_verified ? 'Verified' : 'Unverified'}</span></div>
                <div><strong>Role:</strong> <span class="bc-badge">${esc(user.role)}</span></div>
              </div>
              <button type="button" id="bc-user-logout" class="bc-btn bc-btn-outline" style="margin-top:1.5rem;">Sign Out</button>
            </div>
          </div>
        </section>
        <script>
          document.getElementById('bc-user-logout').addEventListener('click', async () => {
            await fetch('/api/public/login/logout', { method: 'POST' });
            location.href = (window.__bcPrefix || '') + '/login';
          });
        </script>`
    };
  }

  const layout = ctx.getModuleLayout('login');
  const slotDef = ctx.getModule('login')?.manifest?.imageSlots?.authImage || { aspectRatio: '16 / 10', label: 'Account Image' };
  const biz = typeof ctx.getBusinessDetails === 'function' ? ctx.getBusinessDetails() : null;
  const brandLogo = biz?.brandLogo || {};
  const logoHtml = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:42px; max-width:170px; width:auto; object-fit:contain; margin:0 0 1rem;" />`
    : '';
  const logoCentered = brandLogo.url
    ? `<img src="${esc(brandLogo.url)}" alt="${esc(brandLogo.alt || biz?.businessName || 'Brand')}" style="display:block; max-height:42px; max-width:170px; width:auto; object-fit:contain; margin:0 auto 1rem;" />`
    : '';

  const authCard = `
    <div class="bc-card">
      <div style="display:flex; gap:0.5rem; margin-bottom:1.25rem;">
        <button type="button" id="bc-tab-signin" class="bc-btn bc-btn-primary" style="flex:1;">Sign In</button>
        ${settings.allowRegistration !== false ? '<button type="button" id="bc-tab-register" class="bc-btn bc-btn-outline" style="flex:1;">Create Account</button>' : ''}
      </div>
      <form id="bc-signin-form">
        <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" placeholder="Enter your email" required /></label>
        <label class="bc-label"><span>Password *</span><input type="password" name="password" class="bc-input" placeholder="Enter your password" required /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Sign In</button>
      </form>
      <form id="bc-register-form" style="display:none;">
        <label class="bc-label"><span>Full Name *</span><input type="text" name="name" class="bc-input" required /></label>
        <label class="bc-label"><span>Email Address *</span><input type="email" name="email" class="bc-input" required /></label>
        <label class="bc-label"><span>Password (min 6 chars) *</span><input type="password" name="password" class="bc-input" required minlength="6" /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Create Account</button>
      </form>
      <div id="bc-auth-result" style="margin-top:1rem; font-size:0.9rem;"></div>
      <div id="bc-resend-wrap" style="display:none; margin-top:0.75rem;">
        <button type="button" id="bc-resend-btn" class="bc-btn bc-btn-outline" style="width:100%;">Resend Verification Email</button>
      </div>
      <form id="bc-2fa-form" style="display:none;">
        <p class="bc-muted" id="bc-2fa-info" style="font-size:0.9rem;"></p>
        <label class="bc-label"><span>6-digit code *</span><input type="text" name="code" class="bc-input" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required /></label>
        <button type="submit" class="bc-btn bc-btn-primary" style="width:100%;">Verify Code</button>
        <button type="button" id="bc-2fa-resend" class="bc-btn bc-btn-ghost" style="width:100%; margin-top:0.5rem;">Resend Code</button>
      </form>
    </div>`;

  let bodyHtml = '';
  if (layout === 'centered-card' || layout === 'login-card') {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container" style="max-width:520px;">
          <div style="text-align:center; margin-bottom:2rem;">
            ${logoCentered}
            <h1 class="bc-h1" data-bc-edit="text">${esc(settings.heading)}</h1>
            <p class="bc-muted" data-bc-edit="text">${esc(settings.description || '')}</p>
          </div>
          ${authCard}
        </div>
      </section>`;
  } else if (layout === 'login-panel') {
    bodyHtml = `
      <section class="bc-section bc-bg-section bc-login-panel">
        ${ctx.renderImageSlot(settings.authImage, { ...slotDef, aspectRatio: 'auto' }, 'bc-bg-image')}
        <div class="bc-bg-overlay"></div>
        <div class="bc-container bc-bg-content bc-login-panel-inner">
          <div class="bc-login-panel-card">
            ${logoCentered}
            <h1 class="bc-h1">${esc(settings.heading)}</h1>
            <p class="bc-muted">${esc(settings.description || '')}</p>
            ${authCard}
          </div>
        </div>
      </section>`;
  } else {
    bodyHtml = `
      <section class="bc-section bc-layout-login-${layout}">
        <div class="bc-container bc-split" style="align-items:start;">
          <div>
            ${logoHtml}
            <h1 class="bc-display">${esc(settings.heading)}</h1>
            <p class="bc-lead">${esc(settings.description || '')}</p>
            ${ctx.renderImageSlot(settings.authImage, slotDef)}
          </div>
          <div>${authCard}</div>
        </div>
      </section>`;
  }

  return {
    title: 'Account Login',
    html: `
      ${bodyHtml}
      <script>
        (function() {
          const signInForm = document.getElementById('bc-signin-form');
          const regForm = document.getElementById('bc-register-form');
          const tabIn = document.getElementById('bc-tab-signin');
          const tabReg = document.getElementById('bc-tab-register');
          const resEl = document.getElementById('bc-auth-result');
          const resendWrap = document.getElementById('bc-resend-wrap');
          const twofaForm = document.getElementById('bc-2fa-form');
          const twofaInfo = document.getElementById('bc-2fa-info');
          const twofaResend = document.getElementById('bc-2fa-resend');
          let lastEmail = '';
          let challengeId = '';

          if (tabReg) {
            tabReg.addEventListener('click', () => {
              signInForm.style.display = 'none'; regForm.style.display = 'block';
              tabReg.className = 'bc-btn bc-btn-primary'; tabIn.className = 'bc-btn bc-btn-outline';
              resEl.textContent = ''; resendWrap.style.display = 'none';
            });
            tabIn.addEventListener('click', () => {
              regForm.style.display = 'none'; signInForm.style.display = 'block';
              tabIn.className = 'bc-btn bc-btn-primary'; tabReg.className = 'bc-btn bc-btn-outline';
              resEl.textContent = ''; resendWrap.style.display = 'none';
            });
          }

          signInForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const payload = Object.fromEntries(new FormData(e.target).entries());
            lastEmail = payload.email;
            try {
              const res = await fetch('/api/public/login/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
              });
              const out = await res.json();
              if (!res.ok) {
                if (out.code === 'EMAIL_UNVERIFIED') resendWrap.style.display = 'block';
                throw new Error(out.error || 'Sign in failed');
              }
              if (out.requiresTwoFactor) {
                challengeId = out.challengeId;
                signInForm.style.display = 'none';
                if (regForm) regForm.style.display = 'none';
                if (tabIn && tabIn.parentElement) tabIn.parentElement.style.display = 'none';
                if (resendWrap) resendWrap.style.display = 'none';
                if (twofaForm) twofaForm.style.display = 'block';
                if (twofaInfo) twofaInfo.textContent = 'We sent a 6-digit code to ' + (out.email || payload.email) + '.';
                return;
              }
              location.href = (window.__bcPrefix || '') + '/account';
            } catch (err) {
              resEl.textContent = err.message;
              resEl.style.color = 'hsl(var(--destructive))';
            }
          });

          if (regForm) {
            regForm.addEventListener('submit', async (e) => {
              e.preventDefault();
              const payload = Object.fromEntries(new FormData(e.target).entries());
              lastEmail = payload.email;
              try {
                const res = await fetch('/api/public/login/register', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify(payload)
                });
                const out = await res.json();
                if (!res.ok) throw new Error(out.error || 'Registration failed');
                if (out.requiresVerification) {
                  resEl.textContent = 'Account created! Please check your email for a verification link.';
                  resEl.style.color = 'hsl(var(--primary))';
                  resendWrap.style.display = 'block';
                  e.target.reset();
                } else {
                  location.href = (window.__bcPrefix || '') + '/account';
                }
              } catch (err) {
                resEl.textContent = err.message;
                resEl.style.color = 'hsl(var(--destructive))';
              }
            });
          }

          document.getElementById('bc-resend-btn').addEventListener('click', async () => {
            if (!lastEmail) return;
            const res = await fetch('/api/public/login/resend-verification', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email: lastEmail })
            });
            const out = await res.json();
            resEl.textContent = res.ok ? 'Verification email sent!' : (out.error || 'Failed to resend');
            resEl.style.color = res.ok ? 'hsl(var(--primary))' : 'hsl(var(--destructive))';
          });

          if (twofaForm) {
            twofaForm.addEventListener('submit', async (e) => {
              e.preventDefault();
              const payload = Object.fromEntries(new FormData(e.target).entries());
              try {
                const res = await fetch('/api/public/login/verify-2fa', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ challengeId, code: payload.code })
                });
                const out = await res.json();
                if (!res.ok) throw new Error(out.error || 'Verification failed');
                location.href = (window.__bcPrefix || '') + '/account';
              } catch (err) {
                resEl.textContent = err.message;
                resEl.style.color = 'hsl(var(--destructive))';
              }
            });
            twofaResend.addEventListener('click', async () => {
              if (!challengeId) return;
              const res = await fetch('/api/public/login/resend-2fa', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ challengeId })
              });
              const out = await res.json();
              resEl.textContent = res.ok ? 'A new code has been sent.' : (out.error || 'Could not resend code');
              resEl.style.color = res.ok ? 'hsl(var(--primary))' : 'hsl(var(--destructive))';
            });
          }
        })();
      </script>
    `
  };
}

export async function handleApi({ req, parts, body, ctx }) {
  const proto = String(req.headers['x-forwarded-proto'] || (req.socket?.encrypted ? 'https' : 'http'))
    .split(',')[0]
    .trim()
    .toLowerCase();
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost').split(',')[0].trim();
  const prefix = String(req.headers['x-forwarded-prefix'] || '').replace(/\/+$/, '');
  const origin = `${proto}://${host}${prefix}`;
  const secureAttr = proto === 'https' ? '; Secure' : '';

  if (req.method === 'POST' && parts[3] === 'register') {
    try {
      const result = await registerUser(ctx, { ...body, origin });
      const headers = result.token
        ? { 'Set-Cookie': `bc_user_session=${encodeURIComponent(result.token)}; Path=/; HttpOnly; SameSite=Lax${secureAttr}` }
        : {};
      return {
        status: 201,
        headers,
        data: { ok: true, user: result.user, requiresVerification: result.requiresVerification, emailSent: result.emailSent }
      };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'verify') {
    try {
      const { user, token } = verifyEmailToken(ctx, body.token);
      return {
        status: 200,
        headers: { 'Set-Cookie': `bc_user_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secureAttr}` },
        data: { ok: true, user }
      };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'resend-verification') {
    try {
      const res = await resendVerification(ctx, { email: body.email, origin });
      return { status: 200, data: res };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'login') {
    try {
      const result = await beginLogin(ctx, body);
      if (result.requiresTwoFactor) {
        return {
          status: 200,
          data: {
            ok: true,
            requiresTwoFactor: true,
            challengeId: result.challengeId,
            email: result.email,
            emailSent: result.emailSent
          }
        };
      }
      return {
        status: 200,
        headers: { 'Set-Cookie': `bc_user_session=${encodeURIComponent(result.token)}; Path=/; HttpOnly; SameSite=Lax${secureAttr}` },
        data: { ok: true, user: result.user }
      };
    } catch (err) {
      return { status: 401, data: { error: err.message, code: err.code || undefined } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'verify-2fa') {
    try {
      const { user, token } = verifyTwoFactor(ctx, body);
      return {
        status: 200,
        headers: { 'Set-Cookie': `bc_user_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax${secureAttr}` },
        data: { ok: true, user }
      };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'resend-2fa') {
    try {
      const result = await resendTwoFactor(ctx, body);
      return { status: 200, data: result };
    } catch (err) {
      return { status: 400, data: { error: err.message } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'logout') {
    logoutSession(ctx, req);
    return {
      status: 200,
      headers: { 'Set-Cookie': `bc_user_session=; Path=/; HttpOnly; SameSite=Lax${secureAttr}; Max-Age=0` },
      data: { ok: true }
    };
  }
  if (req.method === 'GET' && parts[3] === 'me') {
    const user = getSessionUser(ctx, req);
    return user ? { user } : { status: 401, data: { error: 'Not signed in' } };
  }
  return { status: 404, data: { error: 'Not found' } };
}
