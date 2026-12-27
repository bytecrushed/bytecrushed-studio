import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { recordAuditLog } from '@/lib/audit';
import { checkPortalSiteAccess, revalidateHostedClientSite, withPortalSiteDb } from '@/lib/site-access';

const ALLOWED_MODULES = new Set([
  'store',
  'blog',
  'bookings',
  'events',
  'jobs',
  'contact',
  'newsletter',
  'gallery'
]);

function makeId(prefix: string) {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
}

function toSlug(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || `item-${Date.now().toString(36)}`
  );
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string; module: string }> }
) {
  const { slug, module } = await context.params;
  if (!ALLOWED_MODULES.has(module)) {
    return NextResponse.json({ error: 'Unknown module' }, { status: 404 });
  }
  const requiredPerm = module === 'gallery' ? 'content' : module;
  const access = await checkPortalSiteAccess(slug, requiredPerm);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const payload = withPortalSiteDb(access.site, ({ sqlite }) => {
    switch (module) {
      case 'store':
        return {
          products: sqlite.prepare('SELECT * FROM products ORDER BY created_at DESC').all(),
          orders: sqlite.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 100').all(),
          storeSettings: sqlite.prepare("SELECT * FROM store_settings WHERE id = 'default'").get() || {}
        };
      case 'blog':
        return {
          posts: sqlite.prepare('SELECT * FROM blog_posts ORDER BY created_at DESC').all()
        };
      case 'bookings':
        return {
          services: sqlite.prepare('SELECT * FROM booking_services ORDER BY name ASC').all(),
          bookings: sqlite.prepare('SELECT * FROM bookings ORDER BY created_at DESC LIMIT 100').all()
        };
      case 'events':
        return {
          events: sqlite.prepare('SELECT * FROM events ORDER BY date ASC').all(),
          rsvps: sqlite.prepare('SELECT * FROM event_rsvps ORDER BY created_at DESC LIMIT 100').all()
        };
      case 'jobs':
        return {
          jobs: sqlite.prepare('SELECT * FROM jobs ORDER BY created_at DESC').all(),
          applications: sqlite.prepare('SELECT * FROM job_applications ORDER BY created_at DESC LIMIT 100').all()
        };
      case 'contact':
        return {
          submissions: sqlite.prepare('SELECT * FROM contact_submissions ORDER BY created_at DESC LIMIT 100').all()
        };
      case 'newsletter':
        return {
          subscribers: sqlite.prepare('SELECT * FROM newsletter_subscribers ORDER BY created_at DESC LIMIT 200').all()
        };
      case 'gallery':
        return {
          items: sqlite.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC, created_at DESC').all()
        };
      default:
        return {};
    }
  });

  return NextResponse.json({ ok: true, module, ...payload });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ slug: string; module: string }> }
) {
  const { slug, module } = await context.params;
  if (!ALLOWED_MODULES.has(module)) {
    return NextResponse.json({ error: 'Unknown module' }, { status: 404 });
  }
  const requiredPerm = module === 'gallery' ? 'content' : module;
  const access = await checkPortalSiteAccess(slug, requiredPerm, { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  const now = Date.now();
  const createdId = withPortalSiteDb(access.site, ({ sqlite }) => {
    if (module === 'store') {
      const id = makeId('prod');
      const name = String(body.name || '').trim();
      if (!name) throw new Error('Product name is required');
      const itemSlug = `${toSlug(body.slug || name)}-${crypto.randomBytes(2).toString('hex')}`;
      sqlite
        .prepare(
          `INSERT INTO products (id, slug, name, category, description, price, stock, image_url, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(
          id,
          itemSlug,
          name,
          String(body.category || 'General'),
          String(body.description || ''),
          Math.max(0, Number(body.price || 0)),
          Math.max(0, Math.floor(Number(body.stock || 0))),
          String(body.imageUrl || ''),
          now,
          now
        );
      return id;
    }

    if (module === 'blog') {
      const id = makeId('post');
      const title = String(body.title || '').trim();
      if (!title) throw new Error('Post title is required');
      const status = ['draft', 'scheduled', 'published'].includes(body.status) ? body.status : 'draft';
      const postSlug = `${toSlug(body.slug || title)}-${crypto.randomBytes(2).toString('hex')}`;
      sqlite
        .prepare(
          `INSERT INTO blog_posts (id, slug, title, excerpt, body, category, cover_image, status, published_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          postSlug,
          title,
          String(body.excerpt || ''),
          String(body.body || ''),
          String(body.category || 'Journal'),
          String(body.coverImage || ''),
          status,
          String(body.publishedAt || new Date().toISOString().slice(0, 10)),
          now,
          now
        );
      return id;
    }

    if (module === 'bookings') {
      const id = makeId('srv');
      const name = String(body.name || '').trim();
      if (!name) throw new Error('Service name is required');
      sqlite
        .prepare(
          `INSERT INTO booking_services (id, name, description, duration_mins, price, active)
           VALUES (?, ?, ?, ?, ?, 1)`
        )
        .run(
          id,
          name,
          String(body.description || ''),
          Math.max(10, Number(body.durationMins || 60)),
          Math.max(0, Number(body.price || 0))
        );
      return id;
    }

    if (module === 'events') {
      const id = makeId('evt');
      const title = String(body.title || '').trim();
      if (!title || !body.date) throw new Error('Event title and date are required');
      sqlite
        .prepare(
          `INSERT INTO events (id, title, date, time, location, description, capacity, price, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          id,
          title,
          String(body.date),
          String(body.time || '10:00'),
          String(body.location || ''),
          String(body.description || ''),
          Math.max(1, Number(body.capacity || 20)),
          Math.max(0, Number(body.price || 0)),
          now
        );
      return id;
    }

    if (module === 'jobs') {
      const id = makeId('job');
      const title = String(body.title || '').trim();
      if (!title) throw new Error('Job title is required');
      sqlite
        .prepare(
          `INSERT INTO jobs (id, title, location, type, salary, description, active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .run(
          id,
          title,
          String(body.location || 'United Kingdom'),
          String(body.type || 'Full-time'),
          String(body.salary || ''),
          String(body.description || ''),
          now
        );
      return id;
    }

    if (module === 'gallery') {
      const id = makeId('gal');
      sqlite
        .prepare(
          `INSERT INTO gallery_items (id, title, caption, category, image_url, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, 0, ?)`
        )
        .run(
          id,
          String(body.title || 'Untitled'),
          String(body.caption || ''),
          String(body.category || 'Featured'),
          String(body.imageUrl || ''),
          now
        );
      return id;
    }

    if (module === 'newsletter') {
      const id = makeId('sub');
      const email = String(body.email || '').trim().toLowerCase();
      if (!email.includes('@')) throw new Error('Valid email is required');
      sqlite
        .prepare(
          `INSERT INTO newsletter_subscribers (id, email, status, created_at)
           VALUES (?, ?, 'active', ?)
           ON CONFLICT(email) DO UPDATE SET status = 'active'`
        )
        .run(id, email, now);
      return id;
    }

    throw new Error(`Creating directly in ${module} is not supported`);
  });

  await revalidateHostedClientSite(access.site.slug);
  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: `portal.${module}.created`,
    metadata: { recordId: createdId }
  });

  return NextResponse.json({ ok: true, id: createdId }, { status: 201 });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ slug: string; module: string }> }
) {
  const { slug, module } = await context.params;
  if (!ALLOWED_MODULES.has(module)) {
    return NextResponse.json({ error: 'Unknown module' }, { status: 404 });
  }
  const requiredPerm = module === 'gallery' ? 'content' : module;
  const access = await checkPortalSiteAccess(slug, requiredPerm, { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const body = await request.json().catch(() => null);
  const id = String(body?.id || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Record id is required' }, { status: 400 });
  }

  const now = Date.now();
  withPortalSiteDb(access.site, ({ sqlite }) => {
    if (module === 'store') {
      if (body.entity === 'order') {
        sqlite.prepare('UPDATE orders SET status = ?, updated_at = ? WHERE id = ?').run(String(body.status || 'paid'), now, id);
      } else {
        sqlite
          .prepare(
            `UPDATE products
             SET name = COALESCE(?, name),
                 price = COALESCE(?, price),
                 stock = COALESCE(?, stock),
                 category = COALESCE(?, category),
                 description = COALESCE(?, description),
                 image_url = COALESCE(?, image_url),
                 updated_at = ?
             WHERE id = ?`
          )
          .run(
            body.name ?? null,
            body.price !== undefined ? Number(body.price) : null,
            body.stock !== undefined ? Number(body.stock) : null,
            body.category ?? null,
            body.description ?? null,
            body.imageUrl ?? null,
            now,
            id
          );
      }
      return;
    }

    if (module === 'blog') {
      const status = body.status && ['draft', 'scheduled', 'published'].includes(body.status) ? body.status : null;
      sqlite
        .prepare(
          `UPDATE blog_posts
           SET title = COALESCE(?, title),
               excerpt = COALESCE(?, excerpt),
               body = COALESCE(?, body),
               category = COALESCE(?, category),
               cover_image = COALESCE(?, cover_image),
               status = COALESCE(?, status),
               published_at = COALESCE(?, published_at),
               updated_at = ?
           WHERE id = ?`
        )
        .run(
          body.title ?? null,
          body.excerpt ?? null,
          body.body ?? null,
          body.category ?? null,
          body.coverImage ?? null,
          status,
          body.publishedAt ?? null,
          now,
          id
        );
      return;
    }

    if (module === 'bookings') {
      sqlite.prepare('UPDATE bookings SET status = ? WHERE id = ?').run(String(body.status || 'confirmed'), id);
      return;
    }

    if (module === 'contact') {
      sqlite.prepare('UPDATE contact_submissions SET status = ? WHERE id = ?').run(String(body.status || 'replied'), id);
      return;
    }

    if (module === 'jobs') {
      sqlite.prepare('UPDATE job_applications SET status = ? WHERE id = ?').run(String(body.status || 'reviewed'), id);
      return;
    }

    if (module === 'newsletter') {
      sqlite.prepare('UPDATE newsletter_subscribers SET status = ? WHERE id = ?').run(String(body.status || 'unsubscribed'), id);
    }
  });

  await revalidateHostedClientSite(access.site.slug);
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ slug: string; module: string }> }
) {
  const { slug, module } = await context.params;
  if (!ALLOWED_MODULES.has(module)) {
    return NextResponse.json({ error: 'Unknown module' }, { status: 404 });
  }
  const requiredPerm = module === 'gallery' ? 'content' : module;
  const access = await checkPortalSiteAccess(slug, requiredPerm, { requireWrite: true });
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get('id') || '').trim();
  const entity = String(searchParams.get('entity') || '');
  if (!id) {
    return NextResponse.json({ error: 'id query param is required' }, { status: 400 });
  }

  const tableMap: Record<string, string> = {
    store: entity === 'order' ? 'orders' : 'products',
    blog: 'blog_posts',
    bookings: entity === 'service' ? 'booking_services' : 'bookings',
    events: 'events',
    jobs: entity === 'application' ? 'job_applications' : 'jobs',
    contact: 'contact_submissions',
    newsletter: 'newsletter_subscribers',
    gallery: 'gallery_items'
  };

  const targetTable = tableMap[module];
  withPortalSiteDb(access.site, ({ sqlite }) => {
    sqlite.prepare(`DELETE FROM ${targetTable} WHERE id = ?`).run(id);
  });

  await revalidateHostedClientSite(access.site.slug);
  recordAuditLog({
    actorUserId: access.user.id,
    siteId: access.site.id,
    action: `portal.${module}.deleted`,
    metadata: { id, table: targetTable }
  });

  return NextResponse.json({ ok: true });
}
