import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { resolveDataDir } from '@/lib/data-dir';

const file = () => path.join(resolveDataDir(), 'config.json');
const read = (): Record<string, string> => { try { return JSON.parse(fs.readFileSync(file(), 'utf8')); } catch { return {}; } };

// The API key is write-only: it is never returned to the browser.
export async function GET() {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const c = read();
  return NextResponse.json({ from: c.from ?? '', appUrl: c.appUrl ?? '', hasApiKey: Boolean(c.resendApiKey) });
}

export async function PUT(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const b = await req.json().catch(() => ({}));
  const c = read();
  if (typeof b.from === 'string') c.from = b.from.trim();
  if (typeof b.appUrl === 'string') {
    if (!/^https?:\/\/[^\s/]+$/.test(b.appUrl.trim().replace(/\/$/, ''))) return NextResponse.json({ error: 'appUrl must be an origin like https://rota.example.com' }, { status: 400 });
    c.appUrl = b.appUrl.trim().replace(/\/$/, '');
  }
  if (typeof b.resendApiKey === 'string' && b.resendApiKey) c.resendApiKey = b.resendApiKey.trim();
  fs.writeFileSync(file(), JSON.stringify(c, null, 2), { mode: 0o600 });
  return NextResponse.json({ ok: true });
}
