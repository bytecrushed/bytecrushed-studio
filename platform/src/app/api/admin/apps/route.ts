import { NextResponse } from 'next/server';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { customAppsRoot, listCustomApps } from '@/lib/custom-apps';
import { createCustomProject } from '@/lib/projects';

async function guardAdmin() {
  const guard = await checkSuperAdminAccess();
  if (guard.ok && guard.user) return { user: guard.user };
  return {
    response: NextResponse.json(
      { error: guard.detail || 'Unauthorized', reason: guard.reason },
      { status: guard.reason === 'unauthenticated' ? 401 : 403 }
    )
  };
}

export async function GET() {
  const guard = await guardAdmin();
  if (guard.response) return guard.response;
  return NextResponse.json({ ok: true, root: customAppsRoot(), apps: listCustomApps() });
}

export async function POST(request: Request) {
  const guard = await guardAdmin();
  if (guard.response) return guard.response;

  // body: app fields plus ownerEmail. Every custom app is created together with its customer-linked project.
  const body = await request.json().catch(() => null);
  const result = createCustomProject({
    input: body && typeof body === 'object' ? body : {},
    ownerEmail: String(body?.ownerEmail ?? ''),
    actorUserId: guard.user!.id
  });
  if (!result.ok) return NextResponse.json({ error: result.errors[0], errors: result.errors }, { status: 400 });

  recordAuditLog({
    actorUserId: guard.user!.id,
    action: 'admin.custom_app.registered',
    metadata: { slug: result.app.slug, projectDir: result.app.projectDir }
  });
  return NextResponse.json({ ok: true, app: result.app, site: { slug: result.site.slug }, owner: result.owner, warnings: result.warnings }, { status: 201 });
}
