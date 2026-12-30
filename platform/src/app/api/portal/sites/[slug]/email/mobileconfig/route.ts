import { NextResponse } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { generateAppleMobileconfig, getOpenSrsClusterConfig } from '@bytecrushed/email-hosting';
import { emailDomains, getDb, mailboxes } from '@/db';
import { checkPortalSiteAccess } from '@/lib/site-access';

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'email');
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const url = new URL(request.url);
  const mailboxId = String(url.searchParams.get('mailboxId') || '').trim();
  if (!mailboxId) {
    return NextResponse.json({ error: 'mailboxId query parameter is required' }, { status: 400 });
  }

  const db = getDb();
  const mailbox = db
    .select()
    .from(mailboxes)
    .where(and(eq(mailboxes.id, mailboxId), eq(mailboxes.siteId, access.site.id)))
    .get();
  if (!mailbox || mailbox.status === 'deleted') {
    return NextResponse.json({ error: 'Mailbox not found' }, { status: 404 });
  }

  const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.id, mailbox.emailDomainId)).get();
  const clusterCfg = getOpenSrsClusterConfig(emailDomain?.cluster || 'a', emailDomain?.domain || '');

  const xml = generateAppleMobileconfig({
    email: mailbox.email,
    displayName: mailbox.displayName || mailbox.email,
    imapHost: clusterCfg.imapHost,
    imapPort: clusterCfg.imapPort,
    smtpHost: clusterCfg.smtpHost,
    smtpPort: clusterCfg.smtpPort,
    organization: 'bytecrushed'
  });

  const filename = `${mailbox.localPart}-${emailDomain?.domain || 'mail'}.mobileconfig`.replace(/[^a-z0-9._-]/gi, '_');

  return new NextResponse(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/x-apple-aspen-config; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store'
    }
  });
}
