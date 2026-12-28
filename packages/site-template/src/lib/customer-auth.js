import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export const CUSTOMER_SESSION_COOKIE = 'bc_customer_session';

export function hashPassword(password) {
  const clean = String(password || '');
  if (clean.length < 8) {
    throw new Error('Password must be at least 8 characters');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;
  const [, salt, hex] = storedHash.split(':');
  if (!salt || !hex) return false;
  const derived = crypto.scryptSync(String(password || ''), salt, 32);
  const expected = Buffer.from(hex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function createCustomerSession(sqlite, customerId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const now = Date.now();
  const expiresAt = now + 30 * 86400 * 1000;
  sqlite
    .prepare(
      `INSERT INTO customer_sessions (id, customer_id, token, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(`csess_${crypto.randomBytes(6).toString('hex')}`, customerId, tokenHash, expiresAt, now);
  return { token, expiresAt };
}

export async function readCustomerSessionCookie() {
  const store = await cookies();
  return store.get(CUSTOMER_SESSION_COOKIE)?.value || null;
}

export function getAuthenticatedCustomer(sqlite, rawToken) {
  if (!rawToken) return null;
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const row = sqlite
    .prepare(
      `SELECT c.id, c.email, c.name, c.email_verified, s.expires_at
       FROM customer_sessions s
       INNER JOIN customers c ON c.id = s.customer_id
       WHERE s.token = ?`
    )
    .get(tokenHash);
  if (!row || Number(row.expires_at) < Date.now()) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    emailVerified: Boolean(row.email_verified)
  };
}

/**
 * Links any prior guest orders with the same verified email to this customer account.
 */
export function linkPastGuestOrders(sqlite, customerId, email) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  if (!cleanEmail) return 0;
  const res = sqlite
    .prepare(
      `UPDATE orders
       SET customer_id = ?
       WHERE LOWER(customer_email) = ? AND customer_id IS NULL`
    )
    .run(customerId, cleanEmail);
  return res.changes || 0;
}

export function createDigitalDownloadUrl(assetKey, orderId) {
  const secret = process.env.REVALIDATE_SECRET || 'site-download-secret';
  const exp = Math.floor(Date.now() / 1000) + 900;
  const sig = crypto.createHmac('sha256', secret).update(`${assetKey}:${orderId}:${exp}`).digest('base64url');
  return `/api/public/account?download=${encodeURIComponent(assetKey)}&order=${encodeURIComponent(orderId)}&exp=${exp}&sig=${sig}`;
}
