import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server';
import { createResetToken } from '@/lib/services/passwords';
import { loadMailConfig, resetMessage, sendEmail } from '@/lib/email';

export async function POST(req: Request) {
  const { email } = await req.json().catch(() => ({}));
  const t = createResetToken(getDb(), String(email ?? ''));
  const cfg = loadMailConfig();
  if (t && cfg) await sendEmail(cfg, { to: String(email).trim(), ...resetMessage(cfg, t.token) });
  return NextResponse.json({ ok: true }); // identical response: no account enumeration
}
