import crypto from 'node:crypto';
import path from 'node:path';
import { initializeInstallation, inspectInstallation, verifySetupCode } from './data-dir.ts';
import { openDatabase } from './db/index.ts';
import { hashPassword } from './auth/password.ts';
import { createSession } from './auth/sessions.ts';
import { loadOrCreateKey } from './crypto/vault.ts';

export type SetupResult = { ok: true; token: string } | { ok: false; error: string; status: number };

/** First-run setup: needs the console code; impossible once initialised. Email/push config may be deferred. */
export function completeSetup(dir: string, input: { code: string; email: string; password: string }): SetupResult {
  if (inspectInstallation(dir).status !== 'uninitialized') return { ok: false, error: 'Setup is not available', status: 404 };
  if (!verifySetupCode(input.code, dir)) return { ok: false, error: 'Invalid setup code', status: 403 };
  const email = String(input.email ?? '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: 'Enter a valid email', status: 400 };
  if (String(input.password ?? '').length < 12) return { ok: false, error: 'Password must be at least 12 characters', status: 400 };

  loadOrCreateKey(dir);
  const db = openDatabase(path.join(dir, 'app.db'));
  const id = crypto.randomUUID();
  db.prepare("INSERT INTO users (id, email, password_hash, role, status) VALUES (?, ?, ?, 'admin', 'active')")
    .run(id, email, hashPassword(input.password));
  const token = createSession(db, id);
  initializeInstallation(dir); // marker last: a crash mid-setup leaves an 'invalid' dir to inspect, never a half-ready install
  db.close();
  return { ok: true, token };
}
