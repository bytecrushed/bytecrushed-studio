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
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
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
  return ctx.readModuleData('login', { eyebrow: 'Member Portal', heading: 'Account', description: '', allowRegistration: true, authImage: { url: '', alt: '' } });
}

export function saveLoginSettings(ctx, payload) {
  const cur = getLoginSettings(ctx);
  return ctx.writeModuleData('login', { ...cur, ...payload, authImage: payload.authImage ?? cur.authImage });
}

export function registerUser(ctx, { name, email, password }) {
  ensureAuthTables(ctx);
  const settings = getLoginSettings(ctx);
  if (settings.allowRegistration === false) throw new Error('Public registration is disabled');

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  if (!cleanName || !cleanEmail || !password || String(password).length < 6) {
    throw new Error('Name, valid email, and password (min 6 chars) are required');
  }

  const existing = ctx.db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) throw new Error('An account with this email already exists');

  const now = new Date().toISOString();
  const info = ctx.db
    .prepare('INSERT INTO users (name, email, password_hash, role, active, created_at) VALUES (?, ?, ?, ?, 1, ?)')
    .run(cleanName, cleanEmail, hashPassword(password), 'member', now);

  const user = ctx.db.prepare('SELECT id, name, email, role, active, created_at FROM users WHERE id = ?').get(info.lastInsertRowid);
  const token = createSession(ctx, user.id);
  return { user, token };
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
  const cleanEmail = String(email || '').trim().toLowerCase();
  const userRow = ctx.db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    throw new Error('Invalid email or password');
  }
  if (!userRow.active) throw new Error('This account has been deactivated');

  const token = createSession(ctx, userRow.id);
  const { password_hash: _, ...user } = userRow;
  return { user, token };
}

export function getSessionUser(ctx, req) {
  if (!req?.headers?.cookie) return null;
  ensureAuthTables(ctx);
  const match = req.headers.cookie.match(/(?:^|;\s*)bc_user_session=([^;]+)/);
  if (!match) return null;
  const token = decodeURIComponent(match[1]);
  const row = ctx.db
    .prepare(`SELECT u.id, u.name, u.email, u.role, u.active, s.expires_at
              FROM user_sessions s JOIN users u ON u.id = s.user_id
              WHERE s.token = ?`)
    .get(token);
  if (!row || Date.now() > row.expires_at || !row.active) return null;
  return row;
}

export function logoutSession(ctx, req) {
  if (!req?.headers?.cookie) return;
  ensureAuthTables(ctx);
  const match = req.headers.cookie.match(/(?:^|;\s*)bc_user_session=([^;]+)/);
  if (match) {
    ctx.db.prepare('DELETE FROM user_sessions WHERE token = ?').run(decodeURIComponent(match[1]));
  }
}

export function listUsers(ctx) {
  ensureAuthTables(ctx);
  return ctx.db.prepare('SELECT id, name, email, role, active, created_at FROM users ORDER BY id DESC').all();
}

export function toggleUserActive(ctx, id, active) {
  ensureAuthTables(ctx);
  ctx.db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, Number(id));
  return ctx.db.prepare('SELECT id, name, email, role, active, created_at FROM users WHERE id = ?').get(Number(id));
}

export function deleteUser(ctx, id) {
  ensureAuthTables(ctx);
  ctx.db.prepare('DELETE FROM users WHERE id = ?').run(Number(id));
  return { deleted: Number(id) };
}
