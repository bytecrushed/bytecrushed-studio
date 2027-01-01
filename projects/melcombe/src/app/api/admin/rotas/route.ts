import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';
import { createRota } from '@/lib/services/rota';

export async function POST(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const { weekStart } = await req.json().catch(() => ({}));
  const r = createRota(getDb(), String(weekStart ?? ''));
  return r.ok ? NextResponse.json({ id: r.id }, { status: 201 }) : NextResponse.json({ error: r.error }, { status: 400 });
}

export async function GET(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const db = getDb();
  const weekStart = new URL(req.url).searchParams.get('weekStart');
  const rota = weekStart ? db.prepare('SELECT id, week_start AS weekStart, published FROM rotas WHERE week_start = ?').get(weekStart) : null;
  if (!rota) return NextResponse.json({ rota: null, shifts: [] });
  const shifts = db.prepare(
    `SELECT s.id, s.starts_at AS startsAt, s.ends_at AS endsAt, s.description, s.status, s.location_id AS locationId, l.name AS location, l.color
     FROM shifts s JOIN locations l ON l.id = s.location_id WHERE s.rota_id = ? ORDER BY s.starts_at`
  ).all((rota as { id: string }).id) as { id: string }[];
  const asg = db.prepare(
    `SELECT x.shift_id AS shiftId, x.user_id AS userId, x.response, p.full_name AS fullName FROM shift_assignments x
     LEFT JOIN staff_profiles p ON p.user_id = x.user_id WHERE x.shift_id IN (SELECT id FROM shifts WHERE rota_id = ?)`
  ).all((rota as { id: string }).id) as { shiftId: string }[];
  return NextResponse.json({ rota, shifts: shifts.map((s) => ({ ...s, assignees: asg.filter((x) => x.shiftId === s.id) })) });
}
