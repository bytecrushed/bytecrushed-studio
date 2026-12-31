import { NextResponse } from 'next/server';
import { getHostedSiteStatus } from '@bytecrushed/hosting';
import { checkSuperAdminAccess } from '@/lib/guards';
import { recordAuditLog } from '@/lib/audit';
import {
  buildCustomApp,
  getCustomApp,
  removeCustomApp,
  startCustomApp,
  stopCustomApp
} from '@/lib/custom-apps';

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
  const app = getCustomApp(slug);
  if (!app) return { response: NextResponse.json({ error: 'App not found' }, { status: 404 }) };
  return { app, user: guard.user };
}

export async function GET(_request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  return NextResponse.json({ ok: true, app: loaded.app, runtime: getHostedSiteStatus(loaded.app!.slug) });
}

/** body: { action: 'start' | 'stop' | 'restart' | 'build' } */
export async function POST(request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  const app = loaded.app!;

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action ?? '');
  if (!['start', 'stop', 'restart', 'build'].includes(action)) {
    return NextResponse.json({ error: 'action must be start, stop, restart or build' }, { status: 400 });
  }

  recordAuditLog({ actorUserId: loaded.user!.id, action: `admin.custom_app.${action}`, metadata: { slug: app.slug } });

  if (action === 'build') {
    const build = await buildCustomApp(app);
    return NextResponse.json(
      { ok: build.ok, output: build.output, runtime: getHostedSiteStatus(app.slug) },
      { status: build.ok ? 200 : 500 }
    );
  }

  if (action === 'stop') {
    const result = await stopCustomApp(app);
    return NextResponse.json({ ok: true, ...result });
  }

  if (action === 'restart') await stopCustomApp(app);
  try {
    const result = await startCustomApp(getCustomApp(app.slug)!);
    if (!result.ok) return NextResponse.json({ error: result.errors[0], errors: result.errors }, { status: 400 });
    return NextResponse.json({ ok: true, runtime: result.runtime });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to start app', runtime: getHostedSiteStatus(app.slug) },
      { status: 500 }
    );
  }
}

/** Unregisters the app. Files and data on disk are left untouched. */
export async function DELETE(_request: Request, context: Ctx) {
  const loaded = await load(context);
  if (loaded.response) return loaded.response;
  await removeCustomApp(loaded.app!);
  recordAuditLog({
    actorUserId: loaded.user!.id,
    action: 'admin.custom_app.unregistered',
    metadata: { slug: loaded.app!.slug }
  });
  return NextResponse.json({ ok: true });
}
