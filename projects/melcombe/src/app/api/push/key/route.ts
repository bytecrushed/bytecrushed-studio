import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/guard';
import { loadOrCreateVapid } from '@/lib/notifications/vapid-store';

export async function GET() {
  const a = await requireUser();
  if ('error' in a) return a.error;
  return NextResponse.json({ publicKey: loadOrCreateVapid().publicKey });
}
