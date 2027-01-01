import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';

export type PushSender = (sub: { endpoint: string; keys: unknown }, payload: { title: string; body: string | null }) => Promise<void>;

/** In-app notification and its push job are written in one transaction, so jobs survive restarts. */
export function notify(db: DatabaseSync, userId: string, title: string, body: string | null = null): string {
  const id = crypto.randomUUID();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO notifications (id, user_id, title, body) VALUES (?, ?, ?, ?)').run(id, userId, title, body);
    db.prepare('INSERT INTO push_outbox (id, notification_id) VALUES (?, ?)').run(crypto.randomUUID(), id);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return id;
}

const MAX_ATTEMPTS = 8;
const backoffSec = (attempts: number) => Math.min(3600, 30 * 2 ** attempts);

/**
 * Delivers due jobs (at-least-once: a crash after send but before the mark can resend).
 * Run from a single in-process timer; each row is claimed by bumping next_attempt_at first,
 * so an overlapping tick cannot double-send an in-flight job.
 */
export async function processOutbox(db: DatabaseSync, send: PushSender, now = new Date()): Promise<{ sent: number; failed: number }> {
  const due = db.prepare(
    `SELECT o.id, o.attempts, n.user_id, n.title, n.body FROM push_outbox o JOIN notifications n ON n.id = o.notification_id
     WHERE o.delivered_at IS NULL AND o.attempts < ? AND o.next_attempt_at <= ? ORDER BY o.next_attempt_at LIMIT 50`
  ).all(MAX_ATTEMPTS, now.toISOString().replace('T', ' ').slice(0, 19)) as any[];
  let sent = 0, failed = 0;
  for (const job of due) {
    const claim = db.prepare('UPDATE push_outbox SET next_attempt_at = ? WHERE id = ? AND delivered_at IS NULL AND next_attempt_at <= ?')
      .run(new Date(now.getTime() + 120e3).toISOString().replace('T', ' ').slice(0, 19), job.id, now.toISOString().replace('T', ' ').slice(0, 19));
    if (Number(claim.changes) === 0) continue;
    const subs = db.prepare('SELECT endpoint, keys_json FROM push_subscriptions WHERE user_id = ?').all(job.user_id) as any[];
    try {
      for (const s of subs) await send({ endpoint: s.endpoint, keys: JSON.parse(s.keys_json) }, { title: job.title, body: job.body });
      db.prepare("UPDATE push_outbox SET delivered_at = datetime('now'), attempts = attempts + 1 WHERE id = ?").run(job.id);
      sent++;
    } catch (err) {
      const attempts = job.attempts + 1;
      db.prepare('UPDATE push_outbox SET attempts = ?, last_error = ?, next_attempt_at = ? WHERE id = ?').run(
        attempts, String((err as Error).message).slice(0, 500),
        new Date(now.getTime() + backoffSec(attempts) * 1000).toISOString().replace('T', ' ').slice(0, 19), job.id
      );
      failed++;
    }
  }
  return { sent, failed };
}
