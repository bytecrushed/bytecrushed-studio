import { NextResponse } from 'next/server';
import { evaluateBillingGraceLifecycle } from '@/lib/billing';
import { checkSuperAdminAccess } from '@/lib/guards';

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const authHeader = request.headers.get('authorization') || '';

  let authorized = false;
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    authorized = true;
  } else {
    const guard = await checkSuperAdminAccess();
    if (guard.ok) authorized = true;
  }

  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json().catch(() => ({}));
  const nowMs = body?.nowMs ? Number(body.nowMs) : Date.now();
  const result = await evaluateBillingGraceLifecycle(nowMs);
  return NextResponse.json({ ok: true, ...result });
}
