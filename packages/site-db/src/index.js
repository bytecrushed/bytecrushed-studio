import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema.js';

export * from './schema.js';

export const SANITIZED_CLIENT_TABLES = [
  'orders',
  'order_items',
  'shipments',
  'customers',
  'customer_sessions',
  'customer_verifications',
  'customer_addresses',
  'bookings',
  'event_rsvps',
  'job_applications',
  'contact_submissions',
  'newsletter_subscribers',
  'outbound_webhooks',
  'webhook_deliveries',
  'reviews'
];

export const SITE_DB_INIT_SQL = `
CREATE TABLE IF NOT EXISTS site_settings (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  business_name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'trade',
  tagline TEXT DEFAULT '',
  contact_email TEXT DEFAULT '',
  contact_phone TEXT DEFAULT '',
  address TEXT DEFAULT '',
  opening_hours TEXT DEFAULT '',
  header_layout TEXT NOT NULL DEFAULT 'header-classic',
  footer_layout TEXT NOT NULL DEFAULT 'footer-columns',
  cookie_banner_enabled INTEGER NOT NULL DEFAULT 1,
  copyright_text TEXT DEFAULT '',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS theme_config (
  id TEXT PRIMARY KEY,
  preset_id TEXT NOT NULL DEFAULT 'swiss-minimal',
  mode TEXT NOT NULL DEFAULT 'light',
  font_pairing TEXT,
  radius_scale TEXT,
  border_weight TEXT,
  shadow_depth TEXT,
  motion_level TEXT,
  palette_overrides_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS pages (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  seo_title TEXT DEFAULT '',
  seo_description TEXT DEFAULT '',
  nav_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS page_sections (
  id TEXT PRIMARY KEY,
  page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  module_id TEXT NOT NULL,
  layout_id TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible INTEGER NOT NULL DEFAULT 1,
  data_json TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS legal_docs (
  id TEXT PRIMARY KEY,
  doc_type TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  url TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  alt_text TEXT DEFAULT '',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'General',
  description TEXT DEFAULT '',
  price REAL NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0,
  image_url TEXT DEFAULT '',
  product_type TEXT NOT NULL DEFAULT 'physical',
  digital_asset_key TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  sku TEXT DEFAULT '',
  price_delta REAL NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS store_settings (
  id TEXT PRIMARY KEY,
  currency TEXT NOT NULL DEFAULT 'GBP',
  tax_mode TEXT NOT NULL DEFAULT 'no_vat',
  vat_rate_percent REAL NOT NULL DEFAULT 20,
  click_and_collect_enabled INTEGER NOT NULL DEFAULT 1,
  free_shipping_threshold REAL NOT NULL DEFAULT 35,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS shipping_zones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  countries_json TEXT NOT NULL DEFAULT '["GB"]',
  flat_rate REAL NOT NULL DEFAULT 4.5,
  free_over REAL
);

CREATE TABLE IF NOT EXISTS discounts (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'percent',
  value REAL NOT NULL DEFAULT 10,
  active INTEGER NOT NULL DEFAULT 1,
  expires_at INTEGER
);

CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT,
  email_verified INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_sessions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_verifications (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  token TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  line1 TEXT NOT NULL,
  line2 TEXT DEFAULT '',
  city TEXT NOT NULL,
  postcode TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'GB',
  is_default INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
  customer_email TEXT NOT NULL,
  customer_name TEXT DEFAULT '',
  fulfilment_type TEXT NOT NULL DEFAULT 'shipping',
  tax_mode TEXT NOT NULL DEFAULT 'no_vat',
  status TEXT NOT NULL DEFAULT 'awaiting_payment',
  subtotal REAL NOT NULL DEFAULT 0,
  shipping_total REAL NOT NULL DEFAULT 0,
  tax_total REAL NOT NULL DEFAULT 0,
  total REAL NOT NULL DEFAULT 0,
  stripe_session_id TEXT,
  return_reason TEXT,
  expires_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT,
  product_name TEXT NOT NULL,
  unit_price REAL NOT NULL DEFAULT 0,
  quantity INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS shipments (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  carrier TEXT DEFAULT 'Royal Mail',
  tracking_number TEXT,
  label_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  body TEXT DEFAULT '',
  approved INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS blog_posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  excerpt TEXT DEFAULT '',
  body TEXT DEFAULT '',
  category TEXT DEFAULT 'Journal',
  cover_image TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published',
  published_at TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS gallery_items (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  caption TEXT DEFAULT '',
  category TEXT DEFAULT 'Featured',
  image_url TEXT DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS booking_services (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT DEFAULT '',
  duration_mins INTEGER NOT NULL DEFAULT 60,
  price REAL NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS bookings (
  id TEXT PRIMARY KEY,
  service_id TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT DEFAULT '',
  requested_date TEXT NOT NULL,
  requested_time TEXT NOT NULL,
  notes TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT DEFAULT '10:00',
  location TEXT DEFAULT '',
  description TEXT DEFAULT '',
  capacity INTEGER NOT NULL DEFAULT 20,
  price REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS event_rsvps (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  guests INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  location TEXT DEFAULT 'United Kingdom',
  type TEXT DEFAULT 'Full-time',
  salary TEXT DEFAULT '',
  description TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS job_applications (
  id TEXT PRIMARY KEY,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  note TEXT DEFAULT '',
  cv_url TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS contact_submissions (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS outbound_webhooks (
  id TEXT PRIMARY KEY,
  target_url TEXT NOT NULL,
  events_json TEXT NOT NULL DEFAULT '[]',
  signing_secret TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id TEXT PRIMARY KEY,
  webhook_id TEXT NOT NULL REFERENCES outbound_webhooks(id) ON DELETE CASCADE,
  event_name TEXT NOT NULL,
  status_code INTEGER,
  response_body TEXT,
  created_at INTEGER NOT NULL
);
`;

function newId(prefix = 'id') {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;
}

export function openSiteDb(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  sqlite.pragma('journal_mode = WAL');
  sqlite.pragma('foreign_keys = ON');
  sqlite.exec(SITE_DB_INIT_SQL);
  const db = drizzle(sqlite, { schema });
  return {
    sqlite,
    db,
    close() {
      sqlite.close();
    }
  };
}

export function seedSiteFromSeedData(handle, seedData) {
  const { sqlite } = handle;
  const now = Date.now();

  const existing = sqlite.prepare('SELECT id FROM site_settings LIMIT 1').get();
  if (existing) return { seeded: false };

  const tx = sqlite.transaction(() => {
    const s = seedData.settings || {};
    sqlite
      .prepare(
        `INSERT INTO site_settings (id, slug, business_name, industry, tagline, contact_email, contact_phone, address, opening_hours, header_layout, footer_layout, cookie_banner_enabled, copyright_text, updated_at)
         VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        s.slug || 'site',
        s.businessName || 'My Business',
        s.industry || 'trade',
        s.tagline || '',
        s.contactEmail || '',
        s.contactPhone || '',
        s.address || '',
        s.openingHours || '',
        s.headerLayout || 'header-classic',
        s.footerLayout || 'footer-columns',
        s.cookieBannerEnabled === false ? 0 : 1,
        s.copyrightText || '',
        now
      );

    const t = seedData.theme || {};
    sqlite
      .prepare(
        `INSERT INTO theme_config (id, preset_id, mode, font_pairing, radius_scale, border_weight, shadow_depth, motion_level, palette_overrides_json, updated_at)
         VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        t.presetId || 'swiss-minimal',
        t.mode || 'light',
        t.fontPairing || null,
        t.radiusScale || null,
        t.borderWeight || null,
        t.shadowDepth || null,
        t.motionLevel || null,
        JSON.stringify(t.paletteOverrides || {}),
        now
      );

    sqlite
      .prepare(
        `INSERT OR IGNORE INTO store_settings (id, currency, tax_mode, vat_rate_percent, click_and_collect_enabled, free_shipping_threshold, updated_at)
         VALUES ('default', 'GBP', 'no_vat', 20, 1, 35, ?)`
      )
      .run(now);

    sqlite
      .prepare(
        `INSERT OR IGNORE INTO shipping_zones (id, name, countries_json, flat_rate, free_over)
         VALUES ('zone_uk', 'UK Tracked 48', '["GB"]', 4.5, 35)`
      )
      .run();

    for (const [pageIdx, page] of (seedData.pages || []).entries()) {
      const pageId = page.id || newId('pg');
      sqlite
        .prepare(
          `INSERT INTO pages (id, slug, title, seo_title, seo_description, nav_order, visible, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          pageId,
          page.slug,
          page.title,
          page.seoTitle || page.title,
          page.seoDescription || '',
          page.navOrder ?? pageIdx,
          page.visible === false ? 0 : 1,
          now,
          now
        );

      for (const [secIdx, sec] of (page.sections || []).entries()) {
        sqlite
          .prepare(
            `INSERT INTO page_sections (id, page_id, module_id, layout_id, sort_order, visible, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            sec.id || newId('sec'),
            pageId,
            sec.moduleId,
            sec.layoutId,
            sec.sortOrder ?? secIdx,
            sec.visible === false ? 0 : 1,
            JSON.stringify(sec.data || {}),
            now
          );
      }
    }

    for (const doc of seedData.legalDocs || []) {
      sqlite
        .prepare(
          `INSERT OR REPLACE INTO legal_docs (id, doc_type, title, content, updated_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(newId('leg'), doc.docType, doc.title, doc.content, now);
    }

    const records = seedData.seedRecords || {};
    for (const p of records.products || []) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO products (id, slug, name, category, description, price, stock, image_url, active, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(newId('prod'), p.slug, p.name, p.category || 'General', p.description || '', Number(p.price || 0), Number(p.stock || 0), p.imageUrl || '', now, now);
    }

    for (const post of records.blogPosts || []) {
      sqlite
        .prepare(
          `INSERT OR IGNORE INTO blog_posts (id, slug, title, excerpt, body, category, cover_image, status, published_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)`
        )
        .run(newId('post'), post.slug, post.title, post.excerpt || '', post.body || post.excerpt || '', post.category || 'Journal', post.coverImage || '', post.publishedAt || new Date().toISOString().slice(0, 10), now, now);
    }

    for (const [i, item] of (records.galleryItems || []).entries()) {
      sqlite
        .prepare(
          `INSERT INTO gallery_items (id, title, caption, category, image_url, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(newId('gal'), item.title, item.caption || '', item.category || 'Featured', item.imageUrl || '', i, now);
    }

    for (const srv of records.bookingServices || []) {
      sqlite
        .prepare(
          `INSERT INTO booking_services (id, name, description, duration_mins, price, active)
           VALUES (?, ?, ?, ?, ?, 1)`
        )
        .run(newId('srv'), srv.name, srv.description || '', Number(srv.durationMins || 60), Number(srv.price || 0));
    }

    for (const ev of records.events || []) {
      sqlite
        .prepare(
          `INSERT INTO events (id, title, date, time, location, description, capacity, price, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(newId('evt'), ev.title, ev.date, ev.time || '10:00', ev.location || '', ev.description || '', Number(ev.capacity || 20), Number(ev.price || 0), now);
    }

    for (const job of records.jobs || []) {
      sqlite
        .prepare(
          `INSERT INTO jobs (id, title, location, type, salary, description, active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
        )
        .run(newId('job'), job.title, job.location || 'United Kingdom', job.type || 'Full-time', job.salary || '', job.description || '', now);
    }
  });

  tx();
  return { seeded: true };
}

/** Adds pages and starter records for add-ons enabled after generation. Never touches existing pages. */
export function addModulePagesToSiteDb(handle, patch = {}) {
  const { sqlite } = handle;
  const now = Date.now();
  const pages = patch.pages || [];
  const records = patch.seedRecords || {};
  let pagesAdded = 0;

  const tx = sqlite.transaction(() => {
    let nav = Number(sqlite.prepare('SELECT COALESCE(MAX(nav_order), -1) AS n FROM pages').get().n) + 1;
    for (const page of pages) {
      if (sqlite.prepare('SELECT 1 FROM pages WHERE slug = ?').get(page.slug)) continue;
      const pageId = newId('pg');
      sqlite
        .prepare(
          `INSERT INTO pages (id, slug, title, seo_title, seo_description, nav_order, visible, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
        )
        .run(pageId, page.slug, page.title, page.seoTitle || page.title, page.seoDescription || '', nav++, now, now);
      for (const [i, sec] of (page.sections || []).entries()) {
        sqlite
          .prepare(
            `INSERT INTO page_sections (id, page_id, module_id, layout_id, sort_order, visible, data_json, updated_at)
             VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .run(newId('sec'), pageId, sec.moduleId, sec.layoutId, i, JSON.stringify(sec.data || {}), now);
      }
      pagesAdded += 1;
    }

    const empty = (table) => !sqlite.prepare(`SELECT 1 FROM ${table} LIMIT 1`).get();
    if (empty('products')) {
      for (const p of records.products || []) {
        sqlite
          .prepare(
            `INSERT OR IGNORE INTO products (id, slug, name, category, description, price, stock, image_url, active, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`
          )
          .run(newId('prod'), p.slug, p.name, p.category || 'General', p.description || '', Number(p.price || 0), Number(p.stock || 0), p.imageUrl || '', now, now);
      }
    }
    if (empty('blog_posts')) {
      for (const post of records.blogPosts || []) {
        sqlite
          .prepare(
            `INSERT OR IGNORE INTO blog_posts (id, slug, title, excerpt, body, category, cover_image, status, published_at, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'published', ?, ?, ?)`
          )
          .run(newId('post'), post.slug, post.title, post.excerpt || '', post.body || post.excerpt || '', post.category || 'Journal', post.coverImage || '', post.publishedAt || new Date().toISOString().slice(0, 10), now, now);
      }
    }
    if (empty('booking_services')) {
      for (const srv of records.bookingServices || []) {
        sqlite
          .prepare(`INSERT INTO booking_services (id, name, description, duration_mins, price, active) VALUES (?, ?, ?, ?, ?, 1)`)
          .run(newId('srv'), srv.name, srv.description || '', Number(srv.durationMins || 60), Number(srv.price || 0));
      }
    }
    if (empty('events')) {
      for (const ev of records.events || []) {
        sqlite
          .prepare(
            `INSERT INTO events (id, title, date, time, location, description, capacity, price, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(newId('evt'), ev.title, ev.date, ev.time || '10:00', ev.location || '', ev.description || '', Number(ev.capacity || 20), Number(ev.price || 0), now);
      }
    }
    if (empty('jobs')) {
      for (const job of records.jobs || []) {
        sqlite
          .prepare(
            `INSERT INTO jobs (id, title, location, type, salary, description, active, created_at)
             VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
          )
          .run(newId('job'), job.title, job.location || 'United Kingdom', job.type || 'Full-time', job.salary || '', job.description || '', now);
      }
    }
  });
  tx();
  return { pagesAdded };
}

export function readFullSiteState(handle) {
  const { sqlite } = handle;
  const settingsRow = sqlite.prepare('SELECT * FROM site_settings WHERE id = ?').get('default') || {};
  const themeRow = sqlite.prepare('SELECT * FROM theme_config WHERE id = ?').get('default') || {};
  const pageRows = sqlite.prepare('SELECT * FROM pages ORDER BY nav_order ASC, created_at ASC').all();
  const sectionRows = sqlite.prepare('SELECT * FROM page_sections ORDER BY sort_order ASC').all();
  const legalRows = sqlite.prepare('SELECT * FROM legal_docs ORDER BY doc_type ASC').all();

  const sectionsByPage = new Map();
  for (const row of sectionRows) {
    let parsedData = {};
    try {
      parsedData = JSON.parse(row.data_json || '{}');
    } catch {
      parsedData = {};
    }
    const list = sectionsByPage.get(row.page_id) || [];
    list.push({
      id: row.id,
      pageId: row.page_id,
      moduleId: row.module_id,
      layoutId: row.layout_id,
      sortOrder: row.sort_order,
      visible: Boolean(row.visible),
      data: parsedData
    });
    sectionsByPage.set(row.page_id, list);
  }

  let paletteOverrides = {};
  try {
    paletteOverrides = JSON.parse(themeRow.palette_overrides_json || '{}');
  } catch {
    paletteOverrides = {};
  }

  return {
    settings: {
      slug: settingsRow.slug || '',
      businessName: settingsRow.business_name || '',
      industry: settingsRow.industry || 'trade',
      tagline: settingsRow.tagline || '',
      contactEmail: settingsRow.contact_email || '',
      contactPhone: settingsRow.contact_phone || '',
      address: settingsRow.address || '',
      openingHours: settingsRow.opening_hours || '',
      headerLayout: settingsRow.header_layout || 'header-classic',
      footerLayout: settingsRow.footer_layout || 'footer-columns',
      cookieBannerEnabled: settingsRow.cookie_banner_enabled !== 0,
      copyrightText: settingsRow.copyright_text || ''
    },
    theme: {
      presetId: themeRow.preset_id || 'swiss-minimal',
      mode: themeRow.mode || 'light',
      fontPairing: themeRow.font_pairing || null,
      radiusScale: themeRow.radius_scale || null,
      borderWeight: themeRow.border_weight || null,
      shadowDepth: themeRow.shadow_depth || null,
      motionLevel: themeRow.motion_level || null,
      paletteOverrides
    },
    pages: pageRows.map((p) => ({
      id: p.id,
      slug: p.slug,
      title: p.title,
      seoTitle: p.seo_title || p.title,
      seoDescription: p.seo_description || '',
      navOrder: p.nav_order,
      visible: Boolean(p.visible),
      sections: sectionsByPage.get(p.id) || []
    })),
    legalDocs: legalRows.map((d) => ({
      id: d.id,
      docType: d.doc_type,
      title: d.title,
      content: d.content
    })),
    dbData: {
      products: sqlite.prepare('SELECT * FROM products WHERE active = 1 ORDER BY created_at ASC').all().map((r) => ({
        id: r.id,
        slug: r.slug,
        name: r.name,
        category: r.category,
        description: r.description,
        price: r.price,
        stock: r.stock,
        imageUrl: r.image_url
      })),
      blogPosts: sqlite.prepare("SELECT * FROM blog_posts WHERE status = 'published' ORDER BY created_at DESC").all().map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        excerpt: r.excerpt,
        body: r.body,
        category: r.category,
        coverImage: r.cover_image,
        publishedAt: r.published_at
      })),
      galleryItems: sqlite.prepare('SELECT * FROM gallery_items ORDER BY sort_order ASC').all().map((r) => ({
        id: r.id,
        title: r.title,
        caption: r.caption,
        category: r.category,
        imageUrl: r.image_url
      })),
      bookingServices: sqlite.prepare('SELECT * FROM booking_services WHERE active = 1').all().map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        durationMins: r.duration_mins,
        price: r.price
      })),
      events: sqlite.prepare('SELECT * FROM events ORDER BY date ASC').all().map((r) => ({
        id: r.id,
        title: r.title,
        date: r.date,
        time: r.time,
        location: r.location,
        description: r.description,
        capacity: r.capacity,
        price: r.price
      })),
      jobs: sqlite.prepare('SELECT * FROM jobs WHERE active = 1 ORDER BY created_at DESC').all().map((r) => ({
        id: r.id,
        title: r.title,
        location: r.location,
        type: r.type,
        salary: r.salary,
        description: r.description
      }))
    }
  };
}

export function saveBuilderState(handle, payload = {}) {
  const { sqlite } = handle;
  const now = Date.now();

  const tx = sqlite.transaction(() => {
    if (payload.settings) {
      const s = payload.settings;
      sqlite
        .prepare(
          `INSERT INTO site_settings (id, slug, business_name, industry, tagline, contact_email, contact_phone, address, opening_hours, header_layout, footer_layout, cookie_banner_enabled, copyright_text, updated_at)
           VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             business_name = excluded.business_name,
             industry = excluded.industry,
             tagline = excluded.tagline,
             contact_email = excluded.contact_email,
             contact_phone = excluded.contact_phone,
             address = excluded.address,
             opening_hours = excluded.opening_hours,
             header_layout = excluded.header_layout,
             footer_layout = excluded.footer_layout,
             cookie_banner_enabled = excluded.cookie_banner_enabled,
             copyright_text = excluded.copyright_text,
             updated_at = excluded.updated_at`
        )
        .run(
          s.slug || 'site',
          s.businessName || 'My Business',
          s.industry || 'trade',
          s.tagline || '',
          s.contactEmail || '',
          s.contactPhone || '',
          s.address || '',
          s.openingHours || '',
          s.headerLayout || 'header-classic',
          s.footerLayout || 'footer-columns',
          s.cookieBannerEnabled === false ? 0 : 1,
          s.copyrightText || '',
          now
        );
    }

    if (payload.theme) {
      const t = payload.theme;
      sqlite
        .prepare(
          `INSERT INTO theme_config (id, preset_id, mode, font_pairing, radius_scale, border_weight, shadow_depth, motion_level, palette_overrides_json, updated_at)
           VALUES ('default', ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             preset_id = excluded.preset_id,
             mode = excluded.mode,
             font_pairing = excluded.font_pairing,
             radius_scale = excluded.radius_scale,
             border_weight = excluded.border_weight,
             shadow_depth = excluded.shadow_depth,
             motion_level = excluded.motion_level,
             palette_overrides_json = excluded.palette_overrides_json,
             updated_at = excluded.updated_at`
        )
        .run(
          t.presetId || 'swiss-minimal',
          t.mode || 'light',
          t.fontPairing || null,
          t.radiusScale || null,
          t.borderWeight || null,
          t.shadowDepth || null,
          t.motionLevel || null,
          JSON.stringify(t.paletteOverrides || {}),
          now
        );
    }

    if (Array.isArray(payload.pages)) {
      sqlite.prepare('DELETE FROM page_sections').run();
      sqlite.prepare('DELETE FROM pages').run();

      for (const [pIdx, page] of payload.pages.entries()) {
        const pageId = page.id || newId('pg');
        sqlite
          .prepare(
            `INSERT INTO pages (id, slug, title, seo_title, seo_description, nav_order, visible, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            pageId,
            page.slug,
            page.title || 'Untitled Page',
            page.seoTitle || page.title || '',
            page.seoDescription || '',
            page.navOrder ?? pIdx,
            page.visible === false ? 0 : 1,
            now,
            now
          );

        for (const [sIdx, sec] of (page.sections || []).entries()) {
          sqlite
            .prepare(
              `INSERT INTO page_sections (id, page_id, module_id, layout_id, sort_order, visible, data_json, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
              sec.id || newId('sec'),
              pageId,
              sec.moduleId,
              sec.layoutId,
              sec.sortOrder ?? sIdx,
              sec.visible === false ? 0 : 1,
              JSON.stringify(sec.data || {}),
              now
            );
        }
      }
    }

    if (Array.isArray(payload.legalDocs)) {
      for (const doc of payload.legalDocs) {
        sqlite
          .prepare(
            `INSERT INTO legal_docs (id, doc_type, title, content, updated_at)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(doc_type) DO UPDATE SET
               title = excluded.title,
               content = excluded.content,
               updated_at = excluded.updated_at`
          )
          .run(doc.id || newId('leg'), doc.docType, doc.title, doc.content, now);
      }
    }
  });

  tx();
  return readFullSiteState(handle);
}

/**
 * Safely clones a site SQLite database while strictly wiping all private client
 * operational data (orders, customers, bookings, enquiries, subscribers, webhooks)
 * and running VACUUM so deleted PII cannot remain in free SQLite pages.
 */
export function cloneAndSanitizeSiteDb(sourceDbPath, targetDbPath, { slug, name } = {}) {
  if (!fs.existsSync(sourceDbPath)) {
    throw new Error(`Source database not found: ${sourceDbPath}`);
  }
  fs.mkdirSync(path.dirname(targetDbPath), { recursive: true });

  // Checkpoint WAL on source before copying so all committed data is in the main file
  const srcHandle = openSiteDb(sourceDbPath);
  try {
    srcHandle.sqlite.pragma('wal_checkpoint(TRUNCATE)');
  } finally {
    srcHandle.close();
  }

  // Remove stale target WAL/SHM files if overwriting
  for (const suffix of ['', '-wal', '-shm']) {
    if (fs.existsSync(targetDbPath + suffix)) {
      fs.rmSync(targetDbPath + suffix, { force: true });
    }
  }
  fs.copyFileSync(sourceDbPath, targetDbPath);

  const dstHandle = openSiteDb(targetDbPath);
  try {
    const sanitizeTx = dstHandle.sqlite.transaction(() => {
      for (const tableName of SANITIZED_CLIENT_TABLES) {
        dstHandle.sqlite.prepare(`DELETE FROM ${tableName}`).run();
      }
      if (slug || name) {
        dstHandle.sqlite
          .prepare(
            `UPDATE site_settings
             SET slug = COALESCE(?, slug),
                 business_name = COALESCE(?, business_name),
                 updated_at = ?
             WHERE id = 'default'`
          )
          .run(slug || null, name || null, Date.now());
      }
    });
    sanitizeTx();
    dstHandle.sqlite.pragma('wal_checkpoint(TRUNCATE)');
    dstHandle.sqlite.exec('VACUUM');
    return { sanitizedTables: [...SANITIZED_CLIENT_TABLES], targetDbPath };
  } finally {
    dstHandle.close();
  }
}
