import { NextResponse } from 'next/server';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import { customAppsRoot, listCustomApps, registerCustomApp } from '@/lib/custom-apps';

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

  const body = await request.json().catch(() => null);
  const result = registerCustomApp(body);
  if (!result.ok) return NextResponse.json({ error: result.errors[0], errors: result.errors }, { status: 400 });

  recordAuditLog({
    actorUserId: guard.user!.id,
    action: 'admin.custom_app.registered',
    metadata: { slug: result.app.slug, projectDir: result.app.projectDir }
  });
  return NextResponse.json({ ok: true, app: result.app, warnings: result.warnings }, { status: 201 });
}
