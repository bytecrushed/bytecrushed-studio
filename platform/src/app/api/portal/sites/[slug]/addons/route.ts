import { NextResponse } from 'next/server';
import { checkPortalSiteAccess } from '@/lib/site-access';
import { requestAddon } from '@/lib/project-billing';

/** Customers can only ask. Staff decide, and the price follows automatically. body: { addonId, note? } */
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, undefined, { ownerOnly: true });
  if (!access.ok) return NextResponse.json({ error: access.error }, { status: access.status });
  if (access.site.projectKind === 'custom') {
    return NextResponse.json({ error: 'Custom projects are managed by Bytecrushed. Message us in chat.' }, { status: 400 });
  }
  const body = await request.json().catch(() => ({}));
  const result = requestAddon({ siteId: access.site.id, addonId: body?.addonId, userId: access.user.id, note: body?.note });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, requestId: result.requestId, duplicate: result.duplicate });
}
