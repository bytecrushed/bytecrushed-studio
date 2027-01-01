import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { KNOWN_ADDON_IDS } from '@/lib/plan';
import { applyAddonChanges, getProjectBilling, getSiteAddons, listPendingAddonRequests, getPlanPricing } from '@/lib/project-billing';
import { getSiteCapabilities } from '@/lib/site-capabilities';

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

function payload(site: typeof sites.$inferSelect) {
  return {
    ok: true,
    projectKind: site.projectKind,
    catalogue: getPlanPricing().addons,
    known: KNOWN_ADDON_IDS,
    addons: getSiteAddons(site.id).ids,
    requests: listPendingAddonRequests(site.id).map((r) => ({ id: r.id, addonId: r.addonId, note: r.note, createdAt: r.createdAt.toISOString() })),
    billing: getProjectBilling(site),
    capabilities: getSiteCapabilities(site).enabled
  };
}

export async function GET(_request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  return NextResponse.json(payload(loaded.site!));
}

/** Staff only. body: { add?: string[], remove?: string[] } */
export async function PUT(request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid body' }, { status: 400 });
  let result;
  try {
    result = await applyAddonChanges({ site: loaded.site!, add: body.add, remove: body.remove, actorUserId: loaded.user!.id });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not update add-ons' }, { status: 400 });
  }
  const fresh = getDb().select().from(sites).where(eq(sites.id, loaded.site!.id)).get()!;
  return NextResponse.json({ ...payload(fresh), pagesAdded: result.pagesAdded, pageError: result.pageError });
}
