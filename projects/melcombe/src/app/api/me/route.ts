import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function GET() {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const p = getDb().prepare('SELECT full_name AS fullName FROM staff_profiles WHERE user_id = ?').get(a.user.id) as { fullName: string } | undefined;
  return NextResponse.json({ ...a.user, fullName: p?.fullName ?? a.user.email });
}
