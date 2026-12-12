import {
  getLoginSettings,
  getSessionUser,
  loginUser,
  logoutSession,
  registerUser,
  resendVerification,
  verifyEmailToken
} from '../shared/service.js';

export function matchRoute(pathname) {
  return pathname === '/login' || pathname === '/account' || pathname === '/verify-email';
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
            <span class="bc-eyebrow">Email Verification</span>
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
            <span class="bc-eyebrow">Signed In</span>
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
            location.href = '/login';
          });
        </script>`
    };
  }

  const layout = ctx.getModuleLayout('login');
  const slotDef = ctx.getModule('login')?.manifest?.imageSlots?.authImage || { aspectRatio: '16 / 10', label: 'Account Image' };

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
    </div>`;

  let bodyHtml = '';
  if (layout === 'centered-auth' || layout === 'minimal-auth') {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container" style="max-width:520px;">
          <div style="text-align:center; margin-bottom:2rem;">
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
            <h1 class="bc-h1">${esc(settings.heading)}</h1>
            <p class="bc-muted">${esc(settings.description || '')}</p>
          </div>
          ${authCard}
        </div>
      </section>`;
  } else {
    bodyHtml = `
      <section class="bc-section">
        <div class="bc-container bc-split" style="align-items:start;">
          <div>
            ${settings.eyebrow ? `<span class="bc-eyebrow">${esc(settings.eyebrow)}</span>` : ''}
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
          let lastEmail = '';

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
              location.href = '/account';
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
                  location.href = '/account';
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
        })();
      </script>
    `
  };
}

export async function handleApi({ req, parts, body, ctx }) {
  const proto = req.headers['x-forwarded-proto'] || 'http';
  const origin = `${proto}://${req.headers.host || 'localhost'}`;

  if (req.method === 'POST' && parts[3] === 'register') {
    try {
      const result = await registerUser(ctx, { ...body, origin });
      const headers = result.token
        ? { 'Set-Cookie': `bc_user_session=${encodeURIComponent(result.token)}; Path=/; HttpOnly; SameSite=Lax` }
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
        headers: { 'Set-Cookie': `bc_user_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax` },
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
      const { user, token } = loginUser(ctx, body);
      return {
        status: 200,
        headers: { 'Set-Cookie': `bc_user_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax` },
        data: { ok: true, user }
      };
    } catch (err) {
      return { status: 401, data: { error: err.message, code: err.code || undefined } };
    }
  }
  if (req.method === 'POST' && parts[3] === 'logout') {
    logoutSession(ctx, req);
    return {
      status: 200,
      headers: { 'Set-Cookie': 'bc_user_session=; Path=/; HttpOnly; Max-Age=0' },
      data: { ok: true }
    };
  }
  if (req.method === 'GET' && parts[3] === 'me') {
    const user = getSessionUser(ctx, req);
    return user ? { user } : { status: 401, data: { error: 'Not signed in' } };
  }
  return { status: 404, data: { error: 'Not found' } };
}
