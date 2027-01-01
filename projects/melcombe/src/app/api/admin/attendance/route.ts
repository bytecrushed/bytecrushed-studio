import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function GET() {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const db = getDb();
  const attendance = db.prepare(
    `SELECT t.id, p.full_name AS fullName, l.name AS location, s.starts_at AS startsAt, s.ends_at AS endsAt, t.clock_in_at AS clockInAt, t.clock_out_at AS clockOutAt
     FROM attendance t JOIN shifts s ON s.id = t.shift_id JOIN locations l ON l.id = s.location_id LEFT JOIN staff_profiles p ON p.user_id = t.user_id
     ORDER BY s.starts_at DESC LIMIT 200`
  ).all();
  const failures = db.prepare(
    `SELECT f.id, p.full_name AS fullName, f.action, f.distance_m AS distanceM, f.occurred_at AS occurredAt
     FROM location_failures f LEFT JOIN staff_profiles p ON p.user_id = f.user_id ORDER BY f.occurred_at DESC LIMIT 100`
  ).all();
  return NextResponse.json({ attendance, failures });
}
