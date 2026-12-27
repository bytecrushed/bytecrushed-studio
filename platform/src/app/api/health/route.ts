import { NextResponse } from 'next/server';
import { getSqlite } from '@/db';

export async function GET() {
  const sqlite = getSqlite();
  const check = sqlite.prepare('SELECT 1 AS ok').get() as { ok: number };
  return NextResponse.json({
    ok: check?.ok === 1,
    platform: 'bytecrushed-v2',
    database: 'sqlite'
  });
}
