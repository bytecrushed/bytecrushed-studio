import crypto from 'node:crypto';

export function ensureAuthTables(ctx) {
  ctx.db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'member',
      active INTEGER NOT NULL DEFAULT 1,
      email_verified INTEGER NOT NULL DEFAULT 0,
      verification_token TEXT,
      verification_expires_at INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS user_2fa_challenges (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Safe migration for existing databases created before email verification
  const cols = ctx.db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('email_verified')) {
    ctx.db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0');
  }
  if (!cols.includes('verification_token')) {
    ctx.db.exec('ALTER TABLE users ADD COLUMN verification_token TEXT');
  }
  if (!cols.includes('verification_expires_at')) {
    ctx.db.exec('ALTER TABLE users ADD COLUMN verification_expires_at INTEGER');
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  return derived.length === keyBuf.length && crypto.timingSafeEqual(derived, keyBuf);
}

export function getLoginSettings(ctx) {
  return ctx.readModuleData('login', {
    eyebrow: 'Member Portal',
    heading: 'Account',
    description: '',
    allowRegistration: true,
    requireEmailVerification: true,
    requireTwoFactor: true,
    authImage: { url: '', alt: '' }
  });
}

export function saveLoginSettings(ctx, payload) {
  const cur = getLoginSettings(ctx);
  return ctx.writeModuleData('login', { ...cur, ...payload, authImage: payload.authImage ?? cur.authImage });
}

async function sendVerificationEmail(ctx, { email, name, token, origin }) {
  const siteTitle = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';
  const verifyUrl = `${origin || ''}/verify-email?token=${encodeURIComponent(token)}`;
  const esc = ctx.escapeHtml;
  const html = `
    <div style="font-family:sans-serif; max-width:520px; margin:0 auto; padding:24px;">
      <h2 style="margin:0 0 12px;">Verify your email address</h2>
      <p style="color:#475569; line-height:1.6;">Hi ${esc(name)}, please confirm your email address to activate your account on <strong>${esc(siteTitle)}</strong>.</p>
      <p style="margin:24px 0;">
        <a href="${esc(verifyUrl)}" style="display:inline-block; padding:12px 20px; background:#2563eb; color:#ffffff; text-decoration:none; border-radius:6px; font-weight:600;">Verify Email Address</a>
      </p>
      <p style="color:#64748b; font-size:13px;">Or copy this link: ${esc(verifyUrl)}</p>
    </div>`;
  const text = `Hi ${name}, verify your email for ${siteTitle}: ${verifyUrl}`;
  return ctx.sendEmail({ to: email, subject: `Verify your email — ${siteTitle}`, html, text });
}

function hashCode(challengeId, code) {
  return crypto.createHash('sha256').update(`${challengeId}:${code}`).digest('hex');
}

async function sendTwoFactorEmail(ctx, { email, name, code }) {
  const siteTitle = ctx.project?.siteSettings?.siteTitle || ctx.project?.name || 'Website';
  const esc = ctx.escapeHtml;
  const html = `
    <div style="font-family:sans-serif; max-width:520px; margin:0 auto; padding:24px;">
      <h2 style="margin:0 0 12px;">Your sign-in code</h2>
      <p style="color:#475569; line-height:1.6;">Hi ${esc(name)}, use the code below to finish signing in to <strong>${esc(siteTitle)}</strong>.</p>
      <p style="margin:24px 0; font-size:32px; font-weight:700; letter-spacing:0.18em;">${esc(code)}</p>
      <p style="color:#64748b; font-size:13px;">This code expires in 10 minutes. If you did not try to sign in, you can ignore this email.</p>
    </div>`;
  const text = `Your ${siteTitle} sign-in code is ${code}. It expires in 10 minutes.`;
  return ctx.sendEmail({ to: email, subject: `Your sign-in code — ${siteTitle}`, html, text });
}

function emailConfigured(ctx) {
  return typeof ctx.isEmailConfigured === 'function'
    ? ctx.isEmailConfigured()
    : Boolean(String(process.env.RESEND_API_KEY || '').trim());
}

export async function beginLogin(ctx, { email, password }) {
  ensureAuthTables(ctx);
  const settings = getLoginSettings(ctx);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    throw new Error('Invalid email or password');
  }
  if (!userRow.active) throw new Error('This account has been deactivated');
  if (settings.requireEmailVerification !== false && !userRow.email_verified) {
    const err = new Error('Please verify your email address before signing in');
    err.code = 'EMAIL_UNVERIFIED';
    throw err;
  }

  const useTwoFactor = settings.requireTwoFactor !== false && emailConfigured(ctx);
  if (!useTwoFactor) {
    const token = createSession(ctx, userRow.id);
    const { password_hash: _, verification_token: __, ...user } = userRow;
    return { user, token };
  }

  const challengeId = crypto.randomBytes(24).toString('hex');
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const expiresAt = Date.now() + 10 * 60 * 1000;
  ctx.db.prepare('DELETE FROM user_2fa_challenges WHERE user_id = ?').run(userRow.id);
  ctx.db.prepare(
    'INSERT INTO user_2fa_challenges (id, user_id, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, ?, 0, ?)'
  ).run(challengeId, userRow.id, hashCode(challengeId, code), expiresAt, new Date().toISOString());
  const emailResult = await sendTwoFactorEmail(ctx, { email: userRow.email, name: userRow.name, code });
  return { requiresTwoFactor: true, challengeId, email: userRow.email, emailSent: emailResult.sent };
}

export function verifyTwoFactor(ctx, { challengeId, code }) {
  ensureAuthTables(ctx);
  const cleanId = String(challengeId || '').trim();
  const cleanCode = String(code || '').trim();
  if (!cleanId || !/^\d{6}$/.test(cleanCode)) throw new Error('Enter the 6-digit code from your email');

  const challenge = ctx.db.prepare('SELECT * FROM user_2fa_challenges WHERE id = ?').get(cleanId);
  if (!challenge) throw new Error('This sign-in code has expired. Please sign in again.');
  if (Date.now() > challenge.expires_at) {
    ctx.db.prepare('DELETE FROM user_2fa_challenges WHERE id = ?').run(cleanId);
    throw new Error('Code expired. Please sign in again.');
  }
  if (challenge.attempts >= 5) {
    ctx.db.prepare('DELETE FROM user_2fa_challenges WHERE id = ?').run(cleanId);
    throw new Error('Too many incorrect attempts. Please sign in again.');
  }
  if (hashCode(cleanId, cleanCode) !== challenge.code_hash) {
    ctx.db.prepare('UPDATE user_2fa_challenges SET attempts = attempts + 1 WHERE id = ?').run(cleanId);
    throw new Error('Incorrect code');
  }

  const userRow = ctx.db.prepare('SELECT * FROM users WHERE id = ?').get(challenge.user_id);
  if (!userRow || !userRow.active) throw new Error('This account is unavailable');
  ctx.db.prepare('DELETE FROM user_2fa_challenges WHERE id = ?').run(cleanId);
  const token = createSession(ctx, userRow.id);
  const { password_hash: _, verification_token: __, ...user } = userRow;
  return { user, token };
}

export async function resendTwoFactor(ctx, { challengeId }) {
  ensureAuthTables(ctx);
  const cleanId = String(challengeId || '').trim();
  const challenge = ctx.db.prepare('SELECT * FROM user_2fa_challenges WHERE id = ?').get(cleanId);
  if (!challenge) throw new Error('Sign-in session expired. Please sign in again.');
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE id = ?').get(challenge.user_id);
  if (!userRow || !userRow.active) throw new Error('This account is unavailable');

  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const expiresAt = Date.now() + 10 * 60 * 1000;
  ctx.db.prepare('UPDATE user_2fa_challenges SET code_hash = ?, expires_at = ?, attempts = 0 WHERE id = ?')
    .run(hashCode(cleanId, code), expiresAt, cleanId);
  const emailResult = await sendTwoFactorEmail(ctx, { email: userRow.email, name: userRow.name, code });
  return { ok: true, emailSent: emailResult.sent };
}

export async function registerUser(ctx, { name, email, password, origin = '' }) {
  ensureAuthTables(ctx);
  const settings = getLoginSettings(ctx);
  if (settings.allowRegistration === false) throw new Error('Public registration is disabled');

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  if (!cleanName || !cleanEmail || !cleanEmail.includes('@') || !password || String(password).length < 6) {
    throw new Error('Name, valid email, and password (min 6 chars) are required');
  }

  const existing = ctx.db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) throw new Error('An account with this email already exists');

  const emailConfigured =
    typeof ctx.isEmailConfigured === 'function'
      ? ctx.isEmailConfigured()
      : Boolean(String(process.env.RESEND_API_KEY || '').trim());
  const requireVerify = settings.requireEmailVerification !== false && emailConfigured;
  const verToken = requireVerify ? crypto.randomBytes(32).toString('hex') : null;
  const verExpires = requireVerify ? Date.now() + 1000 * 60 * 60 * 24 : null;
  const now = new Date().toISOString();

  const info = ctx.db
    .prepare(
      `INSERT INTO users (name, email, password_hash, role, active, email_verified, verification_token, verification_expires_at, created_at)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`
    )
    .run(cleanName, cleanEmail, hashPassword(password), 'member', requireVerify ? 0 : 1, verToken, verExpires, now);

  const user = ctx.db
    .prepare('SELECT id, name, email, role, active, email_verified, created_at FROM users WHERE id = ?')
    .get(info.lastInsertRowid);

  if (requireVerify) {
    const emailResult = await sendVerificationEmail(ctx, { email: cleanEmail, name: cleanName, token: verToken, origin });
    return { user, requiresVerification: true, emailSent: emailResult.sent };
  }

  const token = createSession(ctx, user.id);
  return { user, token, requiresVerification: false };
}

export function verifyEmailToken(ctx, token) {
  ensureAuthTables(ctx);
  const cleanToken = String(token || '').trim();
  if (!cleanToken) throw new Error('Verification token is required');

  const row = ctx.db.prepare('SELECT * FROM users WHERE verification_token = ?').get(cleanToken);
  if (!row) throw new Error('Invalid or already used verification link');
  if (row.verification_expires_at && Date.now() > row.verification_expires_at) {
    throw new Error('Verification link has expired. Please request a new one.');
  }

  ctx.db
    .prepare('UPDATE users SET email_verified = 1, verification_token = NULL, verification_expires_at = NULL WHERE id = ?')
    .run(row.id);

  const user = ctx.db
    .prepare('SELECT id, name, email, role, active, email_verified, created_at FROM users WHERE id = ?')
    .get(row.id);
  const sessionToken = createSession(ctx, user.id);
  return { user, token: sessionToken };
}

export async function resendVerification(ctx, { email, origin = '' }) {
  ensureAuthTables(ctx);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const row = ctx.db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!row) throw new Error('No account found with that email');
  if (row.email_verified) throw new Error('This email is already verified');

  const verToken = crypto.randomBytes(32).toString('hex');
  const verExpires = Date.now() + 1000 * 60 * 60 * 24;
  ctx.db.prepare('UPDATE users SET verification_token = ?, verification_expires_at = ? WHERE id = ?').run(verToken, verExpires, row.id);

  const emailResult = await sendVerificationEmail(ctx, { email: row.email, name: row.name, token: verToken, origin });
  return { ok: true, emailSent: emailResult.sent };
}

export function createSession(ctx, userId) {
  ensureAuthTables(ctx);
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 1000 * 60 * 60 * 24 * 7;
  ctx.db.prepare('INSERT INTO user_sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
  return token;
}

export function loginUser(ctx, { email, password }) {
  ensureAuthTables(ctx);
  const settings = getLoginSettings(ctx);
  const cleanEmail = String(email || '').trim().toLowerCase();
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    throw new Error('Invalid email or password');
  }
  if (!userRow.active) throw new Error('This account has been deactivated');
  if (settings.requireEmailVerification !== false && !userRow.email_verified) {
    const err = new Error('Please verify your email address before signing in');
    err.code = 'EMAIL_UNVERIFIED';
    throw err;
  }

  const token = createSession(ctx, userRow.id);
  const { password_hash: _, verification_token: __, ...user } = userRow;
  return { user, token };
}

export function getSessionUser(ctx, req) {
  if (!req?.headers?.cookie) return null;
  ensureAuthTables(ctx);
  const matches = Array.from(req.headers.cookie.matchAll(/(?:^|;\s*)bc_user_session=([^;]+)/g));
  if (!matches.length) return null;
  const stmt = ctx.db.prepare(
    `SELECT u.id, u.name, u.email, u.role, u.active, u.email_verified, s.expires_at
     FROM user_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`
  );
  for (const m of matches) {
    let token = m[1];
    try { token = decodeURIComponent(m[1]); } catch {}
    const row = stmt.get(token);
    if (row && Date.now() <= row.expires_at && row.active) {
      return row;
    }
  }
  return null;
}

export function logoutSession(ctx, req) {
  if (!req?.headers?.cookie) return;
  ensureAuthTables(ctx);
  const matches = Array.from(req.headers.cookie.matchAll(/(?:^|;\s*)bc_user_session=([^;]+)/g));
  const stmt = ctx.db.prepare('DELETE FROM user_sessions WHERE token = ?');
  for (const m of matches) {
    let token = m[1];
    try { token = decodeURIComponent(m[1]); } catch {}
    stmt.run(token);
  }
}

export function listUsers(ctx) {
  ensureAuthTables(ctx);
  return ctx.db.prepare('SELECT id, name, email, role, active, email_verified, created_at FROM users ORDER BY id DESC').all();
}

export function verifyUserManually(ctx, id) {
  ensureAuthTables(ctx);
  ctx.db.prepare('UPDATE users SET email_verified = 1, verification_token = NULL, verification_expires_at = NULL WHERE id = ?').run(Number(id));
  return ctx.db.prepare('SELECT id, name, email, role, active, email_verified, created_at FROM users WHERE id = ?').get(Number(id));
}

export function toggleUserActive(ctx, id, active) {
  ensureAuthTables(ctx);
  ctx.db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, Number(id));
  return ctx.db.prepare('SELECT id, name, email, role, active, email_verified, created_at FROM users WHERE id = ?').get(Number(id));
}

export function deleteUser(ctx, id) {
  ensureAuthTables(ctx);
  ctx.db.prepare('DELETE FROM users WHERE id = ?').run(Number(id));
  return { deleted: Number(id) };
}
