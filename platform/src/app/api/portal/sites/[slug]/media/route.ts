import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { isR2LiveConfigured, uploadObjectToR2 } from '@bytecrushed/cloudflare';
import { getDb, siteDomains } from '@/db';
import { checkPortalSiteAccess, revalidateHostedClientSite, withPortalSiteDb } from '@/lib/site-access';

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/svg+xml': '.svg'
};

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!access.can('media') && !access.can('content') && !access.can('blog') && !access.can('store')) {
    return NextResponse.json({ error: 'Missing media access permission' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const file = searchParams.get('file');
  if (file) {
    const safeName = path.basename(file);
    const out = withPortalSiteDb(access.site, (_handle, siteDir) => {
      const target = path.join(siteDir, 'public', 'uploads', safeName);
      if (!fs.existsSync(target)) return null;
      return fs.readFileSync(target);
    });
    if (!out) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 });
    }
    const ext = path.extname(safeName).toLowerCase();
    const contentType =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'image/jpeg';
    return new NextResponse(out, {
      status: 200,
      headers: { 'Content-Type': contentType, 'Cache-Control': 'public, max-age=3600' }
    });
  }

  const assets = withPortalSiteDb(access.site, ({ sqlite }) =>
    sqlite.prepare('SELECT * FROM media_assets ORDER BY created_at DESC LIMIT 200').all()
  );

  return NextResponse.json({ ok: true, assets });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, undefined, { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!access.can('media') && !access.can('content') && !access.can('blog') && !access.can('store')) {
    return NextResponse.json({ error: 'Missing media upload permission' }, { status: 403 });
  }

  const contentType = request.headers.get('content-type') || '';
  const now = Date.now();
  const id = `med_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;

  if (contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    const file = formData.get('file');
    const altText = String(formData.get('altText') || '').trim();
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Image file is required' }, { status: 400 });
    }
    const ext = ALLOWED_MIME[file.type];
    if (!ext) {
      return NextResponse.json({ error: 'Only JPG, PNG, WebP, GIF, and SVG images are supported' }, { status: 400 });
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be 5MB or smaller' }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeFilename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    let publicUrl = `/uploads/${safeFilename}`;

    // If Cloudflare R2 is configured, upload directly to R2 CDN (cdn.<domain>)
    if (isR2LiveConfigured()) {
      const domainRow = getDb()
        .select({ domain: siteDomains.domain })
        .from(siteDomains)
        .where(eq(siteDomains.siteId, access.site.id))
        .get();
      const uploaded = await uploadObjectToR2({
        key: `sites/${access.site.slug}/${safeFilename}`,
        body: buffer,
        contentType: file.type,
        isPrivate: false,
        cdnDomain: domainRow?.domain || null
      });
      if (uploaded.publicUrl) {
        publicUrl = uploaded.publicUrl;
      }
    }

    const created = withPortalSiteDb(access.site, ({ sqlite }, siteDir) => {
      if (publicUrl.startsWith('/uploads/')) {
        const uploadsDir = path.join(siteDir, 'public', 'uploads');
        fs.mkdirSync(uploadsDir, { recursive: true });
        fs.writeFileSync(path.join(uploadsDir, safeFilename), buffer);
      }

      sqlite
        .prepare(
          `INSERT INTO media_assets (id, filename, url, mime_type, size_bytes, alt_text, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(id, safeFilename, publicUrl, file.type, buffer.length, altText || file.name, now);

      return { id, filename: safeFilename, url: publicUrl, mimeType: file.type, sizeBytes: buffer.length, altText: altText || file.name };
    });

    await revalidateHostedClientSite(access.site.slug);
    return NextResponse.json({ ok: true, asset: created }, { status: 201 });
  }

  const body = await request.json().catch(() => null);
  const url = String(body?.url || '').trim();
  if (!url || (!url.startsWith('https://') && !url.startsWith('/'))) {
    return NextResponse.json({ error: 'Valid https:// or / image URL is required' }, { status: 400 });
  }
  const altText = String(body?.altText || 'Image').trim();
  const filename = path.basename(url.split('?')[0]) || 'remote-image.jpg';

  const asset = withPortalSiteDb(access.site, ({ sqlite }) => {
    sqlite
      .prepare(
        `INSERT INTO media_assets (id, filename, url, mime_type, size_bytes, alt_text, created_at)
         VALUES (?, ?, ?, 'image/jpeg', 0, ?, ?)`
      )
      .run(id, filename, url, altText, now);
    return { id, filename, url, altText };
  });

  return NextResponse.json({ ok: true, asset }, { status: 201 });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const access = await checkPortalSiteAccess(slug, 'media', { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  const { searchParams } = new URL(request.url);
  const id = searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });

  withPortalSiteDb(access.site, ({ sqlite }, siteDir) => {
    const row = sqlite.prepare('SELECT filename, url FROM media_assets WHERE id = ?').get(id);
    if (row?.url?.startsWith('/uploads/')) {
      const target = path.join(siteDir, 'public', 'uploads', path.basename(row.filename));
      if (fs.existsSync(target)) fs.rmSync(target, { force: true });
    }
    sqlite.prepare('DELETE FROM media_assets WHERE id = ?').run(id);
  });

  return NextResponse.json({ ok: true });
}
