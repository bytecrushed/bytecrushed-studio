import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { emailDomains, getDb, siteDomains } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import {
  EMAIL_GRACE_PERIOD_MS,
  createAliasForSite,
  createMailboxForSite,
  deleteAliasForSite,
  deleteMailboxForSite,
  getSiteEmailOverview,
  provisionEmailDomainForSite,
  restoreMailboxForSite,
  startImapMigrationForSite,
  suspendMailboxForSite,
  updateMailboxForSite
} from '@/lib/email-hosting';
import { checkPortalSiteAccess } from '@/lib/site-access';

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'email');
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const overview = getSiteEmailOverview(access.site.id);
  return NextResponse.json({ ok: true, ...overview });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'email', { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => ({}));
  const action = String(body?.action || '').trim();

  try {
    if (action === 'enable-domain') {
      const db = getDb();
      const siteDomainRow = db.select().from(siteDomains).where(eq(siteDomains.siteId, access.site.id)).get();
      const domain = String(body?.domain || siteDomainRow?.domain || '').trim().toLowerCase();
      if (!domain) {
        return NextResponse.json({ error: 'Attach a domain to this site before enabling Business Email.' }, { status: 400 });
      }
      const emailDomain = await provisionEmailDomainForSite({
        siteId: access.site.id,
        domain,
        actorUserId: access.user.id,
        includeMx: Boolean(body?.includeMx)
      });
      return NextResponse.json({ ok: true, emailDomain }, { status: 201 });
    }

    if (action === 'create-mailbox') {
      const out = await createMailboxForSite({
        siteId: access.site.id,
        localPart: String(body?.localPart || ''),
        displayName: String(body?.displayName || ''),
        password: String(body?.password || ''),
        tier: body?.tier === 'pro' ? 'pro' : 'standard',
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, ...out }, { status: 201 });
    }

    if (action === 'update-mailbox') {
      const mailboxId = String(body?.mailboxId || '').trim();
      if (!mailboxId) return NextResponse.json({ error: 'mailboxId is required' }, { status: 400 });
      const out = await updateMailboxForSite({
        siteId: access.site.id,
        mailboxId,
        displayName: body?.displayName !== undefined ? String(body.displayName) : undefined,
        tier: body?.tier === 'pro' ? 'pro' : body?.tier === 'standard' ? 'standard' : undefined,
        password: body?.password !== undefined && String(body.password).length > 0 ? String(body.password) : undefined,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, ...out });
    }

    if (action === 'reset-password') {
      const mailboxId = String(body?.mailboxId || '').trim();
      const password = String(body?.password || '');
      if (!mailboxId || !password) {
        return NextResponse.json({ error: 'mailboxId and password are required' }, { status: 400 });
      }
      const out = await updateMailboxForSite({
        siteId: access.site.id,
        mailboxId,
        password,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, ...out });
    }

    if (action === 'suspend-mailbox') {
      const mailboxId = String(body?.mailboxId || '').trim();
      if (!mailboxId) return NextResponse.json({ error: 'mailboxId is required' }, { status: 400 });
      const mailbox = await suspendMailboxForSite({
        siteId: access.site.id,
        mailboxId,
        allowInbound: body?.allowInbound !== false,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, mailbox });
    }

    if (action === 'restore-mailbox') {
      const mailboxId = String(body?.mailboxId || '').trim();
      if (!mailboxId) return NextResponse.json({ error: 'mailboxId is required' }, { status: 400 });
      const mailbox = await restoreMailboxForSite({
        siteId: access.site.id,
        mailboxId,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, mailbox });
    }

    if (action === 'delete-mailbox') {
      const mailboxId = String(body?.mailboxId || '').trim();
      if (!mailboxId) return NextResponse.json({ error: 'mailboxId is required' }, { status: 400 });
      const out = await deleteMailboxForSite({
        siteId: access.site.id,
        mailboxId,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, ...out });
    }

    if (action === 'create-alias') {
      const isCatchAll = Boolean(body?.isCatchAll);
      const targets = Array.isArray(body?.targets)
        ? body.targets
        : String(body?.targets || '')
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);
      const alias = await createAliasForSite({
        siteId: access.site.id,
        sourceLocalPart: String(body?.sourceLocalPart || ''),
        targets,
        isCatchAll,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, alias }, { status: 201 });
    }

    if (action === 'delete-alias') {
      const aliasId = String(body?.aliasId || '').trim();
      if (!aliasId) return NextResponse.json({ error: 'aliasId is required' }, { status: 400 });
      const out = await deleteAliasForSite({
        siteId: access.site.id,
        aliasId,
        actorUserId: access.user.id
      });
      return NextResponse.json({ ok: true, ...out });
    }

    if (action === 'start-migration') {
      const accounts = Array.isArray(body?.accounts) ? body.accounts : [];
      const out = await startImapMigrationForSite({
        siteId: access.site.id,
        sourceProvider: String(body?.sourceProvider || 'custom'),
        sourceHost: String(body?.sourceHost || ''),
        sourcePort: Number(body?.sourcePort || 993),
        accounts: accounts.map((a: any) => ({
          mailboxId: String(a?.mailboxId || ''),
          sourceUsername: String(a?.sourceUsername || ''),
          sourcePassword: String(a?.sourcePassword || '')
        })),
        actorUserId: access.user.id
      });
      return NextResponse.json(out);
    }

    if (action === 'set-buyout-email-choice') {
      const keepEmail = Boolean(body?.keepEmail);
      const db = getDb();
      const emailDomain = db.select().from(emailDomains).where(eq(emailDomains.siteId, access.site.id)).get();
      if (!emailDomain) {
        return NextResponse.json({ error: 'No email domain configured for this site.' }, { status: 404 });
      }
      const now = new Date();
      db.update(emailDomains)
        .set({
          buyoutKeepEmail: keepEmail,
          status: keepEmail ? (emailDomain.mxCutoverAt ? 'active' : emailDomain.status) : 'grace_buyout',
          emailGraceEndsAt: keepEmail ? null : new Date(now.getTime() + EMAIL_GRACE_PERIOD_MS),
          updatedAt: now
        })
        .where(eq(emailDomains.id, emailDomain.id))
        .run();

      recordAuditLog({
        actorUserId: access.user.id,
        siteId: access.site.id,
        action: 'email.buyout_choice_updated',
        metadata: { keepEmail }
      });

      return NextResponse.json({ ok: true, keepEmail });
    }

    return NextResponse.json({ error: `Unknown email action: ${action}` }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Email operation failed' },
      { status: 400 }
    );
  }
}
