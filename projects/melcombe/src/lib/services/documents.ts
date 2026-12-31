import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { resolveDataDir } from '../data-dir.ts';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Type is decided from file content, never from the client-supplied name or MIME type. */
export function sniffType(b: Buffer): { ext: string; mime: string } | null {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: 'png', mime: 'image/png' };
  return null;
}

const KIND = /^[a-z0-9_-]{1,40}$/;

export function saveDocument(db: DatabaseSync, userId: string, kind: string, data: Buffer, dir: string = resolveDataDir()):
  { ok: true; id: string } | { ok: false; error: string } {
  if (!KIND.test(kind)) return { ok: false, error: 'invalid kind' };
  if (data.length === 0 || data.length > MAX_UPLOAD_BYTES) return { ok: false, error: 'file must be between 1 byte and 5 MB' };
  const type = sniffType(data);
  if (!type) return { ok: false, error: 'only PDF, JPEG and PNG files are accepted' };
  const id = crypto.randomUUID();
  const rel = path.join('uploads', userId, `${id}.${type.ext}`);
  fs.mkdirSync(path.join(dir, 'uploads', userId), { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(dir, rel), data, { flag: 'wx', mode: 0o600 });
  db.prepare('INSERT INTO documents (id, user_id, kind, file_path) VALUES (?, ?, ?, ?)').run(id, userId, kind, rel);
  return { ok: true, id };
}

export function readDocument(db: DatabaseSync, id: string, requester: { id: string; role: string }, dir: string = resolveDataDir()) {
  const d = db.prepare('SELECT user_id, file_path FROM documents WHERE id = ?').get(id) as { user_id: string; file_path: string } | undefined;
  if (!d || (requester.role !== 'admin' && d.user_id !== requester.id)) return null;
  const full = path.resolve(dir, d.file_path);
  if (!full.startsWith(path.resolve(dir, 'uploads') + path.sep)) return null;
  const data = fs.readFileSync(full);
  return { data, mime: sniffType(data)?.mime ?? 'application/octet-stream' };
}
