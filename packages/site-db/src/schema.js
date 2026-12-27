import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

// Multi-page site & content
export const siteSettings = sqliteTable('site_settings', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull(),
  businessName: text('business_name').notNull(),
  industry: text('industry').notNull().default('trade'),
  tagline: text('tagline').default(''),
  contactEmail: text('contact_email').default(''),
  contactPhone: text('contact_phone').default(''),
  address: text('address').default(''),
  openingHours: text('opening_hours').default(''),
  headerLayout: text('header_layout').notNull().default('header-classic'),
  footerLayout: text('footer_layout').notNull().default('footer-columns'),
  cookieBannerEnabled: integer('cookie_banner_enabled', { mode: 'boolean' }).notNull().default(true),
  copyrightText: text('copyright_text').default(''),
  updatedAt: integer('updated_at').notNull()
});

export const themeConfig = sqliteTable('theme_config', {
  id: text('id').primaryKey(),
  presetId: text('preset_id').notNull().default('swiss-minimal'),
  mode: text('mode').notNull().default('light'),
  fontPairing: text('font_pairing'),
  radiusScale: text('radius_scale'),
  borderWeight: text('border_weight'),
  shadowDepth: text('shadow_depth'),
  motionLevel: text('motion_level'),
  paletteOverridesJson: text('palette_overrides_json').notNull().default('{}'),
  updatedAt: integer('updated_at').notNull()
});

export const pages = sqliteTable('pages', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  seoTitle: text('seo_title').default(''),
  seoDescription: text('seo_description').default(''),
  navOrder: integer('nav_order').notNull().default(0),
  visible: integer('visible', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const pageSections = sqliteTable('page_sections', {
  id: text('id').primaryKey(),
  pageId: text('page_id').notNull().references(() => pages.id, { onDelete: 'cascade' }),
  moduleId: text('module_id').notNull(),
  layoutId: text('layout_id').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  visible: integer('visible', { mode: 'boolean' }).notNull().default(true),
  dataJson: text('data_json').notNull().default('{}'),
  updatedAt: integer('updated_at').notNull()
});

export const legalDocs = sqliteTable('legal_docs', {
  id: text('id').primaryKey(),
  docType: text('doc_type').notNull().unique(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const mediaAssets = sqliteTable('media_assets', {
  id: text('id').primaryKey(),
  filename: text('filename').notNull(),
  url: text('url').notNull(),
  mimeType: text('mime_type').notNull().default('image/jpeg'),
  sizeBytes: integer('size_bytes').notNull().default(0),
  altText: text('alt_text').default(''),
  createdAt: integer('created_at').notNull()
});

// Commerce
export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('General'),
  description: text('description').default(''),
  price: real('price').notNull().default(0),
  stock: integer('stock').notNull().default(0),
  imageUrl: text('image_url').default(''),
  productType: text('product_type').notNull().default('physical'),
  digitalAssetKey: text('digital_asset_key'),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const productVariants = sqliteTable('product_variants', {
  id: text('id').primaryKey(),
  productId: text('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  label: text('label').notNull(),
  sku: text('sku').default(''),
  priceDelta: real('price_delta').notNull().default(0),
  stock: integer('stock').notNull().default(0)
});

export const storeSettings = sqliteTable('store_settings', {
  id: text('id').primaryKey(),
  currency: text('currency').notNull().default('GBP'),
  taxMode: text('tax_mode').notNull().default('no_vat'),
  vatRatePercent: real('vat_rate_percent').notNull().default(20),
  clickAndCollectEnabled: integer('click_and_collect_enabled', { mode: 'boolean' }).notNull().default(true),
  freeShippingThreshold: real('free_shipping_threshold').notNull().default(35),
  updatedAt: integer('updated_at').notNull()
});

export const shippingZones = sqliteTable('shipping_zones', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  countriesJson: text('countries_json').notNull().default('["GB"]'),
  flatRate: real('flat_rate').notNull().default(4.5),
  freeOver: real('free_over')
});

export const discounts = sqliteTable('discounts', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  type: text('type').notNull().default('percent'),
  value: real('value').notNull().default(10),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  expiresAt: integer('expires_at')
});

export const customers = sqliteTable('customers', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash'),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const customerSessions = sqliteTable('customer_sessions', {
  id: text('id').primaryKey(),
  customerId: text('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull()
});

export const customerVerifications = sqliteTable('customer_verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  token: text('token').notNull(),
  expiresAt: integer('expires_at').notNull(),
  createdAt: integer('created_at').notNull()
});

export const customerAddresses = sqliteTable('customer_addresses', {
  id: text('id').primaryKey(),
  customerId: text('customer_id').notNull().references(() => customers.id, { onDelete: 'cascade' }),
  line1: text('line1').notNull(),
  line2: text('line2').default(''),
  city: text('city').notNull(),
  postcode: text('postcode').notNull(),
  country: text('country').notNull().default('GB'),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false)
});

export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  customerId: text('customer_id').references(() => customers.id, { onDelete: 'set null' }),
  customerEmail: text('customer_email').notNull(),
  customerName: text('customer_name').default(''),
  fulfilmentType: text('fulfilment_type').notNull().default('shipping'),
  taxMode: text('tax_mode').notNull().default('no_vat'),
  status: text('status').notNull().default('awaiting_payment'),
  subtotal: real('subtotal').notNull().default(0),
  shippingTotal: real('shipping_total').notNull().default(0),
  taxTotal: real('tax_total').notNull().default(0),
  total: real('total').notNull().default(0),
  stripeSessionId: text('stripe_session_id'),
  returnReason: text('return_reason'),
  expiresAt: integer('expires_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const orderItems = sqliteTable('order_items', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  productId: text('product_id'),
  productName: text('product_name').notNull(),
  unitPrice: real('unit_price').notNull().default(0),
  quantity: integer('quantity').notNull().default(1)
});

export const shipments = sqliteTable('shipments', {
  id: text('id').primaryKey(),
  orderId: text('order_id').notNull().references(() => orders.id, { onDelete: 'cascade' }),
  carrier: text('carrier').default('Royal Mail'),
  trackingNumber: text('tracking_number'),
  labelUrl: text('label_url'),
  status: text('status').notNull().default('pending'),
  createdAt: integer('created_at').notNull()
});

export const reviews = sqliteTable('reviews', {
  id: text('id').primaryKey(),
  productId: text('product_id').references(() => products.id, { onDelete: 'cascade' }),
  authorName: text('author_name').notNull(),
  rating: integer('rating').notNull().default(5),
  body: text('body').default(''),
  approved: integer('approved', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at').notNull()
});

// Functional modules
export const blogPosts = sqliteTable('blog_posts', {
  id: text('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  excerpt: text('excerpt').default(''),
  body: text('body').default(''),
  category: text('category').default('Journal'),
  coverImage: text('cover_image').default(''),
  status: text('status').notNull().default('published'),
  publishedAt: text('published_at'),
  createdAt: integer('created_at').notNull(),
  updatedAt: integer('updated_at').notNull()
});

export const galleryItems = sqliteTable('gallery_items', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  caption: text('caption').default(''),
  category: text('category').default('Featured'),
  imageUrl: text('image_url').default(''),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: integer('created_at').notNull()
});

export const bookingServices = sqliteTable('booking_services', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  description: text('description').default(''),
  durationMins: integer('duration_mins').notNull().default(60),
  price: real('price').notNull().default(0),
  active: integer('active', { mode: 'boolean' }).notNull().default(true)
});

export const bookings = sqliteTable('bookings', {
  id: text('id').primaryKey(),
  serviceId: text('service_id'),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').default(''),
  requestedDate: text('requested_date').notNull(),
  requestedTime: text('requested_time').notNull(),
  notes: text('notes').default(''),
  status: text('status').notNull().default('pending'),
  createdAt: integer('created_at').notNull()
});

export const events = sqliteTable('events', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  date: text('date').notNull(),
  time: text('time').default('10:00'),
  location: text('location').default(''),
  description: text('description').default(''),
  capacity: integer('capacity').notNull().default(20),
  price: real('price').notNull().default(0),
  createdAt: integer('created_at').notNull()
});

export const eventRsvps = sqliteTable('event_rsvps', {
  id: text('id').primaryKey(),
  eventId: text('event_id').notNull().references(() => events.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  guests: integer('guests').notNull().default(1),
  createdAt: integer('created_at').notNull()
});

export const jobs = sqliteTable('jobs', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  location: text('location').default('United Kingdom'),
  type: text('type').default('Full-time'),
  salary: text('salary').default(''),
  description: text('description').default(''),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull()
});

export const jobApplications = sqliteTable('job_applications', {
  id: text('id').primaryKey(),
  jobId: text('job_id').references(() => jobs.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  email: text('email').notNull(),
  note: text('note').default(''),
  cvUrl: text('cv_url'),
  status: text('status').notNull().default('new'),
  createdAt: integer('created_at').notNull()
});

export const contactSubmissions = sqliteTable('contact_submissions', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  phone: text('phone').default(''),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'),
  createdAt: integer('created_at').notNull()
});

export const newsletterSubscribers = sqliteTable('newsletter_subscribers', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  status: text('status').notNull().default('active'),
  createdAt: integer('created_at').notNull()
});

// Outbound webhooks
export const outboundWebhooks = sqliteTable('outbound_webhooks', {
  id: text('id').primaryKey(),
  targetUrl: text('target_url').notNull(),
  eventsJson: text('events_json').notNull().default('[]'),
  signingSecret: text('signing_secret').notNull(),
  active: integer('active', { mode: 'boolean' }).notNull().default(true),
  createdAt: integer('created_at').notNull()
});

export const webhookDeliveries = sqliteTable('webhook_deliveries', {
  id: text('id').primaryKey(),
  webhookId: text('webhook_id').notNull().references(() => outboundWebhooks.id, { onDelete: 'cascade' }),
  eventName: text('event_name').notNull(),
  statusCode: integer('status_code'),
  responseBody: text('response_body'),
  createdAt: integer('created_at').notNull()
});
