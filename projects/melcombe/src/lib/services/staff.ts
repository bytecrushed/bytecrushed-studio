import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { destroyUserSessions } from '../auth/sessions.ts';
import { notify } from '../notifications/outbox.ts';

export type StaffStatus = 'invited' | 'pending' | 'active' | 'suspended' | 'closed' | 'rejected';

// Allowed transitions: onboarding review (pending -> active/rejected), then suspend/reactivate/close.
const TRANSITIONS: Record<StaffStatus, StaffStatus[]> = {
  invited: ['pending', 'closed'],
  pending: ['active', 'rejected', 'closed'],
  active: ['suspended', 'closed'],
  suspended: ['active', 'closed'],
  rejected: ['pending', 'closed'],
  closed: []
};

/** Creates an invited staff member and a single-use invitation token (only its hash is stored). */
export function inviteStaff(db: DatabaseSync, email: string, fullName: string): { userId: string; inviteToken: string } {
  const userId = crypto.randomUUID();
  const token = crypto.randomBytes(24).toString('base64url');
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare("INSERT INTO users (id, email, role, status, must_reset_password) VALUES (?, ?, 'staff', 'invited', 1)").run(userId, email.trim().toLowerCase());
    db.prepare('INSERT INTO staff_profiles (user_id, full_name) VALUES (?, ?)').run(userId, fullName);
    db.prepare('INSERT INTO password_tokens (token_hash, user_id, purpose, expires_at) VALUES (?, ?, ?, ?)')
      .run(crypto.createHash('sha256').update(token).digest('hex'), userId, 'invite', new Date(Date.now() + 7 * 864e5).toISOString());
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return { userId, inviteToken: token };
}

export function changeStatus(db: DatabaseSync, userId: string, to: StaffStatus): { ok: boolean; error?: string } {
  const u = db.prepare("SELECT status FROM users WHERE id = ? AND role = 'staff'").get(userId) as { status: StaffStatus } | undefined;
  if (!u) return { ok: false, error: 'not found' };
  if (!TRANSITIONS[u.status].includes(to)) return { ok: false, error: `cannot move from ${u.status} to ${to}` };
  db.prepare('UPDATE users SET status = ? WHERE id = ?').run(to, userId);
  if (to === 'suspended' || to === 'closed' || to === 'rejected') destroyUserSessions(db, userId);
  if (to === 'active') notify(db, userId, 'Your account is active');
  return { ok: true };
}
