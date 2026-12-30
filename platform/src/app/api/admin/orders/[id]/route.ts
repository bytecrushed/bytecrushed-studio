import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, projectOrders } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';

const patchOrderSchema = z.object({
  paymentStatus: z.enum(['pending_quote', 'reserved', 'paid', 'cancelled'])
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json();
  const parsed = patchOrderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid status' }, { status: 400 });
  }

  const { id } = await context.params;
  const db = getDb();
  db.update(projectOrders)
    .set({ paymentStatus: parsed.data.paymentStatus, updatedAt: new Date() })
    .where(eq(projectOrders.id, id))
    .run();

  return NextResponse.json({ ok: true, id, paymentStatus: parsed.data.paymentStatus });
}
