import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

const TTL_DAYS = 30;
const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

/** Returns the raw token once; only its SHA-256 is stored, so a leaked database cannot be replayed. */
export function createSession(db: DatabaseSync, userId: string): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const expires = new Date(Date.now() + TTL_DAYS * 864e5).toISOString();
  db.prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)').run(sha(token), userId, expires);
  return token;
}

export function getSessionUser(db: DatabaseSync, token: string | undefined) {
  if (!token) return null;
  const row = db.prepare(
    `SELECT u.id, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND s.expires_at > ? AND u.status = 'active'`
  ).get(sha(token), new Date().toISOString()) as { id: string; email: string; role: 'admin' | 'staff' } | undefined;
  return row ?? null;
}

export function destroySession(db: DatabaseSync, token: string) {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sha(token));
}

/** Suspending or closing a user must end all their sessions. */
export function destroyUserSessions(db: DatabaseSync, userId: string) {
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
}
