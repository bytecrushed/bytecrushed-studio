import { integer, sqliteTable, text, uniqueIndex, index } from 'drizzle-orm/sqlite-core';

// --- Better Auth Core + Two-Factor Tables ---

export const user = sqliteTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  image: text('image'),
  role: text('role').notNull().default('client'), // 'client' | 'super_admin'
  twoFactorEnabled: integer('two_factor_enabled', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const session = sqliteTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' })
  },
  (table) => [index('idx_session_user').on(table.userId)]
);

export const account = sqliteTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: integer('access_token_expires_at', { mode: 'timestamp_ms' }),
    refreshTokenExpiresAt: integer('refresh_token_expires_at', { mode: 'timestamp_ms' }),
    scope: text('scope'),
    password: text('password'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_account_user').on(table.userId)]
);

export const verification = sqliteTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
  },
  (table) => [index('idx_verification_identifier').on(table.identifier)]
);

export const twoFactor = sqliteTable(
  'two_factor',
  {
    id: text('id').primaryKey(),
    secret: text('secret').notNull(),
    backupCodes: text('backup_codes').notNull(),
    verified: integer('verified', { mode: 'boolean' }).notNull().default(false),
    failedVerificationCount: integer('failed_verification_count').notNull().default(0),
    lockedUntil: integer('locked_until', { mode: 'timestamp_ms' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' })
  },
  (table) => [index('idx_two_factor_user').on(table.userId)]
);

// --- bytecrushed Platform Domain Tables ---

export const sites = sqliteTable(
  'sites',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    industry: text('industry').notNull().default('general'),
    status: text('status').notNull().default('draft'),
    // draft | staging | active | past_due | suspended | buyout_grace | handed_off
    stagingPasscodeHash: text('staging_passcode_hash'),
    approvedForLaunchAt: integer('approved_for_launch_at', { mode: 'timestamp_ms' }),
    approvedByUserId: text('approved_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    planTier: text('plan_tier').notNull().default('essential'),
    // starter | essential | commerce | growth
    stripeCustomerId: text('stripe_customer_id'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    pastDueSince: integer('past_due_since', { mode: 'timestamp_ms' }),
    buyoutPaidAt: integer('buyout_paid_at', { mode: 'timestamp_ms' }),
    buyoutGraceEndsAt: integer('buyout_grace_ends_at', { mode: 'timestamp_ms' }),
    isTemplate: integer('is_template', { mode: 'boolean' }).notNull().default(false),
    port: integer('port'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_sites_status').on(table.status)]
);

export const siteMemberships = sqliteTable(
  'site_memberships',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    role: text('role').notNull().default('owner'), // 'owner' | 'staff'
    permissionsJson: text('permissions_json').notNull().default('["*"]'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    uniqueIndex('idx_site_memberships_unique').on(table.siteId, table.userId),
    index('idx_site_memberships_user').on(table.userId)
  ]
);

export const siteDomains = sqliteTable(
  'site_domains',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    zoneId: text('zone_id'),
    domain: text('domain').notNull().unique(),
    nameserversJson: text('nameservers_json').notNull().default('[]'),
    nsVerifiedAt: integer('ns_verified_at', { mode: 'timestamp_ms' }),
    resendDomainId: text('resend_domain_id'),
    turnstileSiteKey: text('turnstile_site_key'),
    analyticsSiteTag: text('analytics_site_tag'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_site_domains_site').on(table.siteId)]
);

export const siteSecrets = sqliteTable(
  'site_secrets',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    keyName: text('key_name').notNull(),
    ciphertext: text('ciphertext').notNull(),
    updatedByUserId: text('updated_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [uniqueIndex('idx_site_secrets_unique').on(table.siteId, table.keyName)]
);

export const claimTokens = sqliteTable(
  'claim_tokens',
  {
    id: text('id').primaryKey(),
    tokenHash: text('token_hash').notNull().unique(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    invitedEmail: text('invited_email').notNull(),
    role: text('role').notNull().default('owner'),
    permissionsJson: text('permissions_json').notNull().default('["*"]'),
    planTier: text('plan_tier').notNull().default('essential'),
    expiresAt: integer('expires_at', { mode: 'timestamp_ms' }).notNull(),
    claimedAt: integer('claimed_at', { mode: 'timestamp_ms' }),
    claimedByUserId: text('claimed_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdByUserId: text('created_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_claim_tokens_site').on(table.siteId)]
);

export const enquiries = sqliteTable(
  'enquiries',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    businessName: text('business_name').notNull().default(''),
    phone: text('phone').notNull().default(''),
    packageInterest: text('package_interest').notNull().default('custom'),
    budget: text('budget').notNull().default(''),
    message: text('message').notNull(),
    status: text('status').notNull().default('new'), // new | contacted | quoted | won | archived
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_enquiries_status').on(table.status)]
);

export const projectOrders = sqliteTable(
  'project_orders',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').references(() => user.id, { onDelete: 'set null' }),
    siteId: text('site_id').references(() => sites.id, { onDelete: 'set null' }),
    siteSlug: text('site_slug'),
    customerName: text('customer_name').notNull(),
    customerEmail: text('customer_email').notNull(),
    customerPhone: text('customer_phone').notNull().default(''),
    businessName: text('business_name').notNull(),
    industry: text('industry').notNull().default('trade'),
    presetId: text('preset_id').notNull().default('swiss-minimal'),
    brandColor: text('brand_color').notNull().default(''),
    domainPreference: text('domain_preference').notNull().default(''),
    businessSummary: text('business_summary').notNull().default(''),
    selectedModulesJson: text('selected_modules_json').notNull().default('[]'),
    customRequest: text('custom_request').notNull().default(''),
    planTier: text('plan_tier').notNull().default('essential'),
    buildPriceGbp: integer('build_price_gbp').notNull().default(149),
    monthlyPriceGbp: integer('monthly_price_gbp').notNull().default(49),
    dueTodayGbp: integer('due_today_gbp').notNull().default(198),
    buyoutPriceGbp: integer('buyout_price_gbp').notNull().default(395),
    paymentStatus: text('payment_status').notNull().default('reserved'),
    // pending_quote | reserved | paid | cancelled
    paymentMode: text('payment_mode').notNull().default('invoice_reservation'),
    // stripe | test_card | invoice_reservation | custom_quote
    stripeSessionId: text('stripe_session_id'),
    claimUrl: text('claim_url'),
    notes: text('notes').notNull().default(''),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('idx_project_orders_user').on(table.userId),
    index('idx_project_orders_email').on(table.customerEmail),
    index('idx_project_orders_status').on(table.paymentStatus)
  ]
);

export const pushSubscriptions = sqliteTable(
  'push_subscriptions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    userAgent: text('user_agent').notNull().default(''),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_push_user').on(table.userId)]
);

export const backups = sqliteTable(
  'backups',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    filename: text('filename').notNull(),
    filePath: text('file_path').notNull(),
    sizeBytes: integer('size_bytes').notNull().default(0),
    source: text('source').notNull().default('manual'), // manual | scheduled | pre_restore
    createdByUserId: text('created_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_backups_site').on(table.siteId)]
);

export const auditLogs = sqliteTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').references(() => user.id, { onDelete: 'set null' }),
    siteId: text('site_id').references(() => sites.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    metadataJson: text('metadata_json').notNull().default('{}'),
    ipAddress: text('ip_address').notNull().default(''),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_audit_created').on(table.createdAt)]
);

export const platformSettings = sqliteTable('platform_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  isSecret: integer('is_secret', { mode: 'boolean' }).notNull().default(false),
  updatedByUserId: text('updated_by_user_id').references(() => user.id, { onDelete: 'set null' }),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
});

export const studioMessages = sqliteTable(
  'studio_messages',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id').references(() => sites.id, { onDelete: 'cascade' }),
    orderId: text('order_id').references(() => projectOrders.id, { onDelete: 'cascade' }),
    senderUserId: text('sender_user_id').references(() => user.id, { onDelete: 'set null' }),
    senderRole: text('sender_role').notNull(), // 'admin' | 'client'
    senderName: text('sender_name').notNull(),
    body: text('body').notNull(),
    readByAdminAt: integer('read_by_admin_at', { mode: 'timestamp_ms' }),
    readByClientAt: integer('read_by_client_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('idx_studio_messages_site').on(table.siteId, table.createdAt),
    index('idx_studio_messages_order').on(table.orderId, table.createdAt)
  ]
);


