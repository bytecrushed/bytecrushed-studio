import { NextResponse } from 'next/server';
import { checkSuperAdminAccess } from '@/lib/guards';
import { computeWorkQueue } from '@/lib/work-queue';

export const dynamic = 'force-dynamic';

export async function GET() {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }
  return NextResponse.json(computeWorkQueue());
}
