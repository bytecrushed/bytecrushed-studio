import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../auth/password.ts';
import { destroyUserSessions } from '../auth/sessions.ts';

const sha = (t: string) => crypto.createHash('sha256').update(t).digest('hex');

/** Returns a reset token for an active/pending account, or null. Callers must respond identically either way. */
export function createResetToken(db: DatabaseSync, email: string): { token: string; userId: string } | null {
  const u = db.prepare("SELECT id FROM users WHERE email = ? AND status IN ('active','pending')").get(email.trim()) as { id: string } | undefined;
  if (!u) return null;
  const token = crypto.randomBytes(24).toString('base64url');
  db.prepare("INSERT INTO password_tokens (token_hash, user_id, purpose, expires_at) VALUES (?, ?, 'reset', ?)")
    .run(sha(token), u.id, new Date(Date.now() + 3600e3).toISOString());
  return { token, userId: u.id };
}

/**
 * Consumes an invite/reset token: sets the password, clears the forced-reset flag, revokes all sessions.
 * An accepted invitation moves the account to 'pending' (admin review) — it does not self-activate.
 */
export function acceptToken(db: DatabaseSync, token: string, newPassword: string, now = new Date()): { ok: boolean; error?: string } {
  if (String(newPassword).length < 12) return { ok: false, error: 'Password must be at least 12 characters' };
  const row = db.prepare('SELECT user_id, purpose, expires_at, used_at FROM password_tokens WHERE token_hash = ?').get(sha(String(token))) as any;
  if (!row || row.used_at || Date.parse(row.expires_at) < now.getTime()) return { ok: false, error: 'This link is invalid or has expired' };
  db.exec('BEGIN IMMEDIATE');
  try {
    const used = db.prepare("UPDATE password_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL").run(now.toISOString(), sha(String(token)));
    if (Number(used.changes) === 0) throw new Error('already used');
    db.prepare('UPDATE users SET password_hash = ?, must_reset_password = 0 WHERE id = ?').run(hashPassword(newPassword), row.user_id);
    if (row.purpose === 'invite') db.prepare("UPDATE users SET status = 'pending' WHERE id = ? AND status = 'invited'").run(row.user_id);
    db.exec('COMMIT');
  } catch {
    db.exec('ROLLBACK');
    return { ok: false, error: 'This link is invalid or has expired' };
  }
  destroyUserSessions(db, row.user_id);
  return { ok: true };
}
