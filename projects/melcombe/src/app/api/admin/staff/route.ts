import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { inviteStaff } from '@/lib/services/staff';
import { inviteMessage, loadMailConfig, sendEmail } from '@/lib/email';

export async function GET() {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const rows = getDb().prepare(
    `SELECT u.id, u.email, u.status, p.full_name AS fullName FROM users u LEFT JOIN staff_profiles p ON p.user_id = u.id
     WHERE u.role = 'staff' ORDER BY p.full_name COLLATE NOCASE`
  ).all();
  const docs = getDb().prepare('SELECT id, user_id AS userId, kind, verified FROM documents').all() as { userId: string }[];
  return NextResponse.json({ staff: (rows as { id: string }[]).map((r) => ({ ...r, documents: docs.filter((d) => d.userId === r.id) })) });
}

export async function POST(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { email, fullName } = await req.json().catch(() => ({}));
  if (!email || !fullName) return NextResponse.json({ error: 'email and fullName required' }, { status: 400 });
  try {
    const { userId, inviteToken } = inviteStaff(getDb(), String(email), String(fullName));
    // The token is only ever emailed, never returned to the browser.
    const cfg = loadMailConfig();
    const mail = cfg ? await sendEmail(cfg, { to: String(email).trim(), ...inviteMessage(cfg, inviteToken, String(fullName)) }) : { sent: false, reason: 'email provider not configured' };
    return NextResponse.json({ id: userId, emailSent: mail.sent, emailNote: mail.reason }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }
}
