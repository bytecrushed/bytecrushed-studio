import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

// Staff only see shifts assigned to them, and only once the rota is published (or when it has no rota).
export async function GET() {
  const a = await requireUser();
  if ('error' in a) return a.error;
  const rows = getDb().prepare(
    `SELECT s.id, s.starts_at AS startsAt, s.ends_at AS endsAt, s.description, s.status, l.name AS location, l.instructions, x.response
     FROM shift_assignments x JOIN shifts s ON s.id = x.shift_id JOIN locations l ON l.id = s.location_id
     LEFT JOIN rotas r ON r.id = s.rota_id
     WHERE x.user_id = ? AND (r.id IS NULL OR r.published = 1) ORDER BY s.starts_at`
  ).all(a.user.id);
  return NextResponse.json({ shifts: rows });
}
