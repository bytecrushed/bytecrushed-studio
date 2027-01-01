import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { getDb, sites } from '@/db';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { CAPABILITY_IDS, sanitizeOverrides } from '@/lib/capabilities';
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
  return { ok: true, all: CAPABILITY_IDS, projectKind: site.projectKind, appUrl: site.appUrl, ...getSiteCapabilities(site) };
}

export async function GET(_request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  return NextResponse.json(payload(loaded.site!));
}

/** body: { overrides?: Record<capability, boolean>, projectKind?: 'builder' | 'custom', appUrl?: string | null } */
export async function PUT(request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return NextResponse.json({ error: 'Invalid body' }, { status: 400 });

  const patch: Partial<typeof sites.$inferInsert> = { updatedAt: new Date() };
  if ('overrides' in body) patch.capabilityOverridesJson = JSON.stringify(sanitizeOverrides(body.overrides));
  if ('projectKind' in body) {
    if (body.projectKind !== 'builder' && body.projectKind !== 'custom') {
      return NextResponse.json({ error: 'projectKind must be builder or custom' }, { status: 400 });
    }
    patch.projectKind = body.projectKind;
  }
  if ('appUrl' in body) {
    const raw = typeof body.appUrl === 'string' ? body.appUrl.trim() : '';
    if (raw && !/^https?:\/\//i.test(raw)) return NextResponse.json({ error: 'appUrl must be http(s)' }, { status: 400 });
    patch.appUrl = raw || null;
  }

  getDb().update(sites).set(patch).where(eq(sites.id, loaded.site!.id)).run();
  recordAuditLog({
    actorUserId: loaded.user!.id,
    action: 'admin.site.capabilities',
    metadata: { slug: loaded.site!.slug, overrides: patch.capabilityOverridesJson, projectKind: patch.projectKind }
  });
  const fresh = getDb().select().from(sites).where(eq(sites.id, loaded.site!.id)).get()!;
  return NextResponse.json(payload(fresh));
}
