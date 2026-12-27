import { NextResponse } from 'next/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { enquiries, getDb } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';

const updateSchema = z.object({
  id: z.string().min(1),
  status: z.enum(['new', 'contacted', 'quoted', 'won', 'archived'])
});

export async function GET() {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const db = getDb();
  const list = db.select().from(enquiries).orderBy(desc(enquiries.createdAt)).all();
  return NextResponse.json({ ok: true, enquiries: list });
}

export async function PATCH(request: Request) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }

  const body = await request.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid status update' }, { status: 400 });
  }

  const db = getDb();
  db.update(enquiries)
    .set({ status: parsed.data.status })
    .where(eq(enquiries.id, parsed.data.id))
    .run();

  return NextResponse.json({ ok: true });
}
