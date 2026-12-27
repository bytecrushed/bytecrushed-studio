import { NextResponse } from 'next/server';
import { checkPortalSiteAccess, withPortalSiteDb } from '@/lib/site-access';

const SAFE_DATASETS: Record<string, { sql: string; columns: string[]; permission: string }> = {
  orders: {
    sql: 'SELECT id, customer_email, customer_name, fulfilment_type, tax_mode, status, subtotal, shipping_total, tax_total, total, created_at FROM orders ORDER BY created_at DESC',
    columns: ['id', 'customer_email', 'customer_name', 'fulfilment_type', 'tax_mode', 'status', 'subtotal', 'shipping_total', 'tax_total', 'total', 'created_at'],
    permission: 'store'
  },
  products: {
    sql: 'SELECT id, slug, name, category, price, stock, product_type, active, created_at FROM products ORDER BY created_at DESC',
    columns: ['id', 'slug', 'name', 'category', 'price', 'stock', 'product_type', 'active', 'created_at'],
    permission: 'store'
  },
  bookings: {
    sql: 'SELECT id, service_id, customer_name, customer_email, customer_phone, requested_date, requested_time, status, notes, created_at FROM bookings ORDER BY created_at DESC',
    columns: ['id', 'service_id', 'customer_name', 'customer_email', 'customer_phone', 'requested_date', 'requested_time', 'status', 'notes', 'created_at'],
    permission: 'bookings'
  },
  enquiries: {
    sql: 'SELECT id, name, email, phone, message, status, created_at FROM contact_submissions ORDER BY created_at DESC',
    columns: ['id', 'name', 'email', 'phone', 'message', 'status', 'created_at'],
    permission: 'contact'
  },
  subscribers: {
    sql: 'SELECT id, email, status, created_at FROM newsletter_subscribers ORDER BY created_at DESC',
    columns: ['id', 'email', 'status', 'created_at'],
    permission: 'newsletter'
  },
  blog: {
    sql: 'SELECT id, slug, title, category, status, published_at, created_at FROM blog_posts ORDER BY created_at DESC',
    columns: ['id', 'slug', 'title', 'category', 'status', 'published_at', 'created_at'],
    permission: 'blog'
  }
};

function sanitizeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Neutralize Excel/Sheets CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const { searchParams } = new URL(request.url);
  const dataset = String(searchParams.get('dataset') || 'enquiries');
  const format = searchParams.get('format') === 'json' ? 'json' : 'csv';

  const spec = SAFE_DATASETS[dataset];
  if (!spec) {
    return NextResponse.json({ error: 'Invalid export dataset' }, { status: 400 });
  }

  const access = await checkPortalSiteAccess(slug);
  if (!access.ok) {
    return NextResponse.json({ error: access.error }, { status: access.status });
  }
  if (!access.can('exports') && !access.can(spec.permission)) {
    return NextResponse.json({ error: `Missing export or ${spec.permission} permission` }, { status: 403 });
  }

  const rows = withPortalSiteDb(access.site, ({ sqlite }) => sqlite.prepare(spec.sql).all()) as Array<
    Record<string, unknown>
  >;

  const filename = `${access.site.slug}-${dataset}-${new Date().toISOString().slice(0, 10)}.${format}`;

  if (format === 'json') {
    return new NextResponse(JSON.stringify({ site: access.site.slug, dataset, exportedAt: new Date().toISOString(), rows }, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });
  }

  const headerLine = spec.columns.join(',');
  const dataLines = rows.map((row) => spec.columns.map((col) => sanitizeCsvCell(row[col])).join(','));
  const csv = [headerLine, ...dataLines].join('\n');

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`
    }
  });
}
