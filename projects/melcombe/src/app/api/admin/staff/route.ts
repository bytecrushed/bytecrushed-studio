import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { inviteStaff } from '@/lib/services/staff';

export async function GET() {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const rows = getDb().prepare(
    `SELECT u.id, u.email, u.status, p.full_name AS fullName FROM users u LEFT JOIN staff_profiles p ON p.user_id = u.id
     WHERE u.role = 'staff' ORDER BY p.full_name COLLATE NOCASE`
  ).all();
  return NextResponse.json({ staff: rows });
}

export async function POST(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { email, fullName } = await req.json().catch(() => ({}));
  if (!email || !fullName) return NextResponse.json({ error: 'email and fullName required' }, { status: 400 });
  try {
    const { userId } = inviteStaff(getDb(), String(email), String(fullName));
    // The invitation token is delivered by email once a provider is configured; never returned to the browser.
    return NextResponse.json({ id: userId }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Email already in use' }, { status: 409 });
  }
}
