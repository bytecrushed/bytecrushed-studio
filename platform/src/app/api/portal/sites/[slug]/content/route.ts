import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { readFullSiteState } from '@bytecrushed/site-db';
import { getDb, sites } from '@/db';
import { recordAuditLog } from '@/lib/audit';
import { checkPortalSiteAccess, revalidateHostedClientSite, withPortalSiteDb } from '@/lib/site-access';

/**
 * Content-only structured update endpoint for /portal.
 * Deliberately locks layout_id, theme_config, header_layout, footer_layout,
 * and structural page/section order so clients can safely edit copy with zero layout risk.
 */
export async function PUT(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'content', { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid content payload' }, { status: 400 });
  }

  const updatedState = withPortalSiteDb(access.site, (handle) => {
    const { sqlite } = handle;
    const now = Date.now();

    const tx = sqlite.transaction(() => {
      // 1. Update business contact/copy details only (never header_layout / footer_layout)
      if (body.settings && typeof body.settings === 'object') {
        const s = body.settings;
        sqlite
          .prepare(
            `UPDATE site_settings
             SET business_name = COALESCE(?, business_name),
                 tagline = COALESCE(?, tagline),
                 contact_email = COALESCE(?, contact_email),
                 contact_phone = COALESCE(?, contact_phone),
                 address = COALESCE(?, address),
                 opening_hours = COALESCE(?, opening_hours),
                 copyright_text = COALESCE(?, copyright_text),
                 updated_at = ?
             WHERE id = 'default'`
          )
          .run(
            typeof s.businessName === 'string' ? s.businessName.trim() : null,
            typeof s.tagline === 'string' ? s.tagline : null,
            typeof s.contactEmail === 'string' ? s.contactEmail.trim() : null,
            typeof s.contactPhone === 'string' ? s.contactPhone.trim() : null,
            typeof s.address === 'string' ? s.address : null,
            typeof s.openingHours === 'string' ? s.openingHours : null,
            typeof s.copyrightText === 'string' ? s.copyrightText : null,
            now
          );
      }

      // 2. Update section data_json ONLY for existing section IDs (never module_id, layout_id, or sort_order)
      if (Array.isArray(body.sectionUpdates)) {
        const updateSec = sqlite.prepare(
          'UPDATE page_sections SET data_json = ?, updated_at = ? WHERE id = ?'
        );
        for (const item of body.sectionUpdates) {
          if (!item?.id || !item.data || typeof item.data !== 'object') continue;
          updateSec.run(JSON.stringify(item.data), now, String(item.id));
        }
      }

      // 3. Update SEO metadata for existing pages (never slug or visibility/layout)
      if (Array.isArray(body.pageMetaUpdates)) {
        const updatePage = sqlite.prepare(
          'UPDATE pages SET seo_title = ?, seo_description = ?, updated_at = ? WHERE id = ?'
        );
        for (const pm of body.pageMetaUpdates) {
          if (!pm?.id) continue;
          updatePage.run(String(pm.seoTitle || ''), String(pm.seoDescription || ''), now, String(pm.id));
        }
      }

      // 4. Update UK Legal & GDPR policies
      if (Array.isArray(body.legalDocs)) {
        const upsertLegal = sqlite.prepare(
          `UPDATE legal_docs SET title = ?, content = ?, updated_at = ? WHERE doc_type = ?`
        );
        for (const doc of body.legalDocs) {
          if (!doc?.docType) continue;
          upsertLegal.run(String(doc.title || ''), String(doc.content || ''), now, String(doc.docType));
        }
      }
    });

    tx();
    return readFullSiteState(handle);
  });

  if (body.settings?.businessName && typeof body.settings.businessName === 'string') {
    const db = getDb();
    db.update(sites)
      .set({ name: body.settings.businessName.trim(), updatedAt: new Date() })
      .where(eq(sites.id, access.site.id))
      .run();
  }

  const revalidated = await revalidateHostedClientSite(access.site.slug);

  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: 'portal.content.updated',
    metadata: {
      sectionsUpdated: Array.isArray(body.sectionUpdates) ? body.sectionUpdates.length : 0,
      revalidated
    }
  });

  return NextResponse.json({ ok: true, revalidated, state: updatedState });
}
