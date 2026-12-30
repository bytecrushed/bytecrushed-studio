import { NextResponse } from 'next/server';
import { notifySiteTeam } from '@/lib/push';
import { checkPortalSiteAccess } from '@/lib/site-access';

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => ({}));
  const title = String(body?.title || `Alert from ${access.site.name}`).slice(0, 120);
  const message = String(body?.body || 'Push and email notifications are active for bytecrushed workspace.').slice(0, 300);
  const moduleId = String(body?.moduleId || 'contact');

  const result = await notifySiteTeam({
    siteId: access.site.id,
    siteSlug: access.site.slug,
    siteName: access.site.name,
    moduleId,
    title,
    body: message,
    url: `/workspace/${access.site.slug}`
  });

  return NextResponse.json({ ok: true, result });
}
