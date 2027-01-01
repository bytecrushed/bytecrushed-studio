import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { loadWorkspaceEnv } from '../../../scripts/load-env.mjs';

loadWorkspaceEnv();

const email = (process.env.ADMIN_EMAIL || 'admin@bytecrushed.com').trim().toLowerCase();
const name = (process.env.ADMIN_NAME || 'bytecrushed Admin').trim();
const password = (process.env.ADMIN_PASSWORD || '').trim();

const cwd = process.cwd();
const root = path.basename(cwd) === 'platform' ? path.resolve(cwd, '..') : cwd;
const dbPath = process.env.PLATFORM_DB_PATH
  ? path.resolve(process.env.PLATFORM_DB_PATH)
  : path.join(root, 'data', 'bytecrushed.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });
const sqlite = new Database(dbPath);
sqlite.pragma('journal_mode = WAL');
sqlite.pragma('foreign_keys = ON');

// Ensure user table exists if running before first app boot
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS user (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    email_verified INTEGER NOT NULL DEFAULT 0,
    image TEXT,
    role TEXT NOT NULL DEFAULT 'client',
    two_factor_enabled INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS account (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    provider_id TEXT NOT NULL,
    user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    access_token TEXT,
    refresh_token TEXT,
    id_token TEXT,
    access_token_expires_at INTEGER,
    refresh_token_expires_at INTEGER,
    scope TEXT,
    password TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
`);

const existing = sqlite.prepare('SELECT id, email, role FROM user WHERE email = ?').get(email);
if (existing) {
  const now = Date.now();
  sqlite
    .prepare("UPDATE user SET role = 'super_admin', email_verified = 1, updated_at = ? WHERE id = ?")
    .run(now, existing.id);

  if (password) {
    if (password.length < 8) {
      console.error('ADMIN_PASSWORD must be at least 8 characters to reset password.');
      sqlite.close();
      process.exit(1);
    }
    const { hashPassword } = await import('better-auth/crypto');
    const passwordHash = await hashPassword(password);
    const cred = sqlite
      .prepare("SELECT id FROM account WHERE user_id = ? AND provider_id = 'credential'")
      .get(existing.id);

    if (cred) {
      sqlite
        .prepare('UPDATE account SET password = ?, updated_at = ? WHERE id = ?')
        .run(passwordHash, now, cred.id);
    } else {
      sqlite
        .prepare(
          `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)
           VALUES (?, ?, 'credential', ?, ?, ?, ?)`
        )
        .run(crypto.randomUUID(), existing.id, existing.id, passwordHash, now, now);
    }
    console.log(`Updated password and ensured super_admin role for "${email}" (id: ${existing.id}).`);
  } else {
    console.log(`Promoted existing account "${email}" to super_admin (id: ${existing.id}).`);
  }

  console.log('Sign in at /sign-in and complete mandatory TOTP 2FA setup at /admin/security-setup.');
  sqlite.close();
  process.exit(0);
}

if (!password || password.length < 8) {
  console.error(
    'Account not found yet. Set ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) or sign up first on /sign-up, then re-run `npm run db:seed-admin` to promote.'
  );
  sqlite.close();
  process.exit(1);
}

// Use Better Auth's own password hash format (scrypt salt:key)
const { hashPassword } = await import('better-auth/crypto');
const passwordHash = await hashPassword(password);
const userId = crypto.randomUUID();
const accountId = crypto.randomUUID();
const now = Date.now();

sqlite
  .prepare(
    `INSERT INTO user (id, name, email, email_verified, role, two_factor_enabled, created_at, updated_at)
     VALUES (?, ?, ?, 1, 'super_admin', 0, ?, ?)`
  )
  .run(userId, name, email, now, now);

sqlite
  .prepare(
    `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)
     VALUES (?, ?, 'credential', ?, ?, ?, ?)`
  )
  .run(accountId, userId, userId, passwordHash, now, now);

console.log(`Created super_admin account "${email}" (id: ${userId}).`);
console.log('Next step: sign in at /sign-in and complete mandatory 2FA enrolment at /admin/security-setup.');
sqlite.close();
