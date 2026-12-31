import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { inspectInstallation, resolveDataDir } from './data-dir.ts';
import { openDatabase } from './db/index.ts';

const g = globalThis as unknown as { __melDb?: DatabaseSync };

export function getDb(): DatabaseSync {
  if (inspectInstallation().status !== 'ready') throw new Error('Installation is not ready');
  if (!g.__melDb) g.__melDb = openDatabase(path.join(resolveDataDir(), 'app.db'));
  return g.__melDb;
}

export const SESSION_COOKIE = 'mel_session';
export const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 30 };
