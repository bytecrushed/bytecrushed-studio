import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { poundsToPence } from '@/lib/plan';
import { applyCustomPricing, getProjectBilling } from '@/lib/project-billing';

type Ctx = { params: Promise<{ slug: string }> };

async function load(context: Ctx) {
  const guard = await checkSuperAdminAccess();
  if (!guard.ok || !guard.user) {
    return {
      response: NextResponse.json(
        { error: guard.detail || 'Unauthorized', reason: guard.reason },
        { status: guard.reason === 'unauthenticated' ? 401 : 403 }
      )
    };
  }
  const { slug } = await context.params;
  const site = getDb().select().from(sites).where(eq(sites.slug, slug)).get();
  if (!site) return { response: NextResponse.json({ error: 'Site not found' }, { status: 404 }) };
  return { site, user: guard.user };
}

const view = (site: typeof sites.$inferSelect) => ({
  ok: true,
  projectKind: site.projectKind,
  custom: {
    monthlyPence: site.customMonthlyPence,
    setupPence: site.customSetupPence,
    buyoutPence: site.customBuyoutPence,
    note: site.billingNote
  },
  billing: getProjectBilling(site)
});

export async function GET(_request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  return NextResponse.json(view(loaded.site!));
}

/** Custom projects only. body: { monthlyGbp?, setupGbp?, buyoutGbp?, note? } (pounds; null clears). */
export async function PUT(request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  if (loaded.site!.projectKind !== 'custom') {
    return NextResponse.json({ error: 'Builder prices are computed from add-ons and cannot be set.' }, { status: 400 });
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid body' }, { status: 400 });

  const input: Parameters<typeof applyCustomPricing>[0]['input'] = {};
  for (const [field, key] of [['monthlyGbp', 'monthlyPence'], ['setupGbp', 'setupPence'], ['buyoutGbp', 'buyoutPence']] as const) {
    if (field in body) {
      const pence = poundsToPence(body[field]);
      if (Number.isNaN(pence)) return NextResponse.json({ error: `${field} must be a non-negative amount` }, { status: 400 });
      input[key] = pence;
    }
  }
  if ('note' in body) input.note = body.note == null ? null : String(body.note);

  try {
    const result = await applyCustomPricing({ site: loaded.site!, input, actorUserId: loaded.user!.id });
    return NextResponse.json({ ...view(result.site), stripe: result.stripe });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not save pricing' }, { status: 400 });
  }
}
