import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { poundsToPence } from '@/lib/plan';
import { syncCustomSubscription } from '@/lib/project-billing';
import { convertBuilderToCustom } from '@/lib/projects';

/** One-way builder -> custom conversion. body: { confirm: slug, monthlyGbp, setupGbp?, buyoutGbp? } */
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    );
  }
  const { slug } = await context.params;
  const site = getDb().select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) return NextResponse.json({ error: 'Site not found' }, { status: 404 });

  const body = await request.json().catch(() => null);
  if (!body || body.confirm !== slug) {
    return NextResponse.json({ error: 'Send { confirm: "<slug>" } to confirm this one-way conversion.' }, { status: 400 });
  }
  const monthlyPence = poundsToPence(body.monthlyGbp);
  const setupPence = poundsToPence(body.setupGbp);
  const buyoutPence = poundsToPence(body.buyoutGbp);
  if (monthlyPence === null || [monthlyPence, setupPence, buyoutPence].some((v) => v !== null && Number.isNaN(v))) {
    return NextResponse.json({ error: 'monthlyGbp is required; amounts must be non-negative numbers.' }, { status: 400 });
  }

  const result = await convertBuilderToCustom({ site, actorUserId: guard.user.id, monthlyPence, setupPence, buyoutPence });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });

  const fresh = getDb().select().from(sites).where(eq(sites.id, site.id)).get()!;
  const stripe = await syncCustomSubscription(fresh).catch((e) => ({ mode: 'failed' as const, error: String(e?.message || e) }));
  return NextResponse.json({ ok: true, appSlug: result.appSlug, stripe, needsSubscriptionSwap: result.needsSubscriptionSwap && stripe.mode === 'failed' });
}
