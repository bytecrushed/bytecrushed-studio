import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { getDb } from '@/lib/server';

export async function GET() {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  return NextResponse.json({ locations: getDb().prepare('SELECT * FROM locations ORDER BY name COLLATE NOCASE').all() });
}

export async function POST(req: Request) {
  const a = await requireUser('admin');
  if ('error' in a) return a.error;
  const b = await req.json().catch(() => ({}));
  if (!b.name) return NextResponse.json({ error: 'name required' }, { status: 400 });
  const id = crypto.randomUUID();
  getDb().prepare(
    'INSERT INTO locations (id, name, address, postcode, latitude, longitude, geofence_radius_m, instructions, color) VALUES (?,?,?,?,?,?,?,?,?)'
  ).run(id, String(b.name), b.address ?? null, b.postcode ?? null, b.latitude ?? null, b.longitude ?? null, Number(b.geofenceRadiusM) || 100, b.instructions ?? null, b.color ?? null);
  return NextResponse.json({ id }, { status: 201 });
}
