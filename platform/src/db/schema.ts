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
    // builder | custom. Custom apps keep their own management portal; Workspace only links to it.
    projectKind: text('project_kind').notNull().default('builder'),
    capabilityOverridesJson: text('capability_overrides_json').notNull().default('{}'),
    appUrl: text('app_url'),
    // Custom projects only: price set by Bytecrushed staff. Builder prices are always computed from add-ons.
    customMonthlyPence: integer('custom_monthly_pence'),
    customSetupPence: integer('custom_setup_pence'),
    customBuyoutPence: integer('custom_buyout_pence'),
    billingNote: text('billing_note'),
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
    externalMxOverride: integer('external_mx_override', { mode: 'boolean' }).notNull().default(false),
    emailEnabled: integer('email_enabled', { mode: 'boolean' }).notNull().default(false),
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
    emailSeatsStandard: integer('email_seats_standard').notNull().default(0),
    emailSeatsPro: integer('email_seats_pro').notNull().default(0),
    currentEmailProvider: text('current_email_provider').notNull().default(''),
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

// --- Business Email Hosting Tables ---

export const emailDomains = sqliteTable(
  'email_domains',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    siteDomainId: text('site_domain_id').references(() => siteDomains.id, { onDelete: 'set null' }),
    domain: text('domain').notNull().unique(),
    provider: text('provider').notNull().default('simulated'), // 'opensrs' | 'simulated'
    providerDomainId: text('provider_domain_id'),
    cluster: text('cluster').notNull().default('a'), // 'a' | 'b'
    status: text('status').notNull().default('pending_dns'),
    // pending_dns | dns_staged | migrating | active | reverted | external_override | suspended | grace_buyout | closed
    dkimSelector: text('dkim_selector').notNull().default('bcmail'),
    dkimPublicTxt: text('dkim_public_txt'),
    webmailUrl: text('webmail_url').notNull().default('https://webmail.bytecrushed.com'),
    detectedProvider: text('detected_provider').notNull().default('none'),
    dnsSnapshotJson: text('dns_snapshot_json').notNull().default('{}'),
    mxCutoverAt: integer('mx_cutover_at', { mode: 'timestamp_ms' }),
    mxRevertedAt: integer('mx_reverted_at', { mode: 'timestamp_ms' }),
    emailGraceEndsAt: integer('email_grace_ends_at', { mode: 'timestamp_ms' }),
    buyoutKeepEmail: integer('buyout_keep_email', { mode: 'boolean' }).notNull().default(false),
    stripeEmailItemStandardId: text('stripe_email_item_standard_id'),
    stripeEmailItemProId: text('stripe_email_item_pro_id'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('idx_email_domains_site').on(table.siteId),
    index('idx_email_domains_status').on(table.status)
  ]
);

export const mailboxes = sqliteTable(
  'mailboxes',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    emailDomainId: text('email_domain_id')
      .notNull()
      .references(() => emailDomains.id, { onDelete: 'cascade' }),
    localPart: text('local_part').notNull(),
    email: text('email').notNull().unique(),
    displayName: text('display_name').notNull().default(''),
    tier: text('tier').notNull().default('standard'), // 'standard' | 'pro'
    quotaMb: integer('quota_mb').notNull().default(10240),
    status: text('status').notNull().default('active'), // 'active' | 'suspended_inbound_only' | 'deleted'
    suspendedAt: integer('suspended_at', { mode: 'timestamp_ms' }),
    graceDeletesAt: integer('grace_deletes_at', { mode: 'timestamp_ms' }),
    stripeSubscriptionItemId: text('stripe_subscription_item_id'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('idx_mailboxes_site').on(table.siteId),
    index('idx_mailboxes_domain').on(table.emailDomainId),
    index('idx_mailboxes_status').on(table.status)
  ]
);

export const emailAliases = sqliteTable(
  'email_aliases',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    emailDomainId: text('email_domain_id')
      .notNull()
      .references(() => emailDomains.id, { onDelete: 'cascade' }),
    sourceLocalPart: text('source_local_part').notNull(),
    sourceEmail: text('source_email').notNull().unique(),
    targetsJson: text('targets_json').notNull().default('[]'),
    isCatchAll: integer('is_catch_all', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('idx_email_aliases_site').on(table.siteId),
    index('idx_email_aliases_domain').on(table.emailDomainId)
  ]
);

export const emailMigrations = sqliteTable(
  'email_migrations',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    emailDomainId: text('email_domain_id')
      .notNull()
      .references(() => emailDomains.id, { onDelete: 'cascade' }),
    mailboxId: text('mailbox_id').references(() => mailboxes.id, { onDelete: 'set null' }),
    sourceProvider: text('source_provider').notNull().default('custom'),
    sourceHost: text('source_host').notNull(),
    sourcePort: integer('source_port').notNull().default(993),
    sourceUsername: text('source_username').notNull(),
    vaultSecretKey: text('vault_secret_key'),
    phase: text('phase').notNull().default('pre_sync'), // 'pre_sync' | 'delta_2h' | 'delta_24h'
    status: text('status').notNull().default('queued'), // 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
    providerJobId: text('provider_job_id'),
    migratedCount: integer('migrated_count').notNull().default(0),
    skippedCount: integer('skipped_count').notNull().default(0),
    errorCount: integer('error_count').notNull().default(0),
    errorsJson: text('errors_json').notNull().default('[]'),
    scheduledFor: integer('scheduled_for', { mode: 'timestamp_ms' }),
    startedAt: integer('started_at', { mode: 'timestamp_ms' }),
    completedAt: integer('completed_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [
    index('idx_email_migrations_site').on(table.siteId),
    index('idx_email_migrations_domain').on(table.emailDomainId),
    index('idx_email_migrations_status').on(table.status)
  ]
);

export const customApps = sqliteTable(
  'custom_apps',
  {
    id: text('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    projectDir: text('project_dir').notNull(),
    startCommand: text('start_command').notNull(),
    buildCommand: text('build_command'),
    healthPath: text('health_path').notNull().default('/api/health'),
    nodeVersion: text('node_version').notNull(),
    port: integer('port'),
    restartBurst: integer('restart_burst').notNull().default(5),
    restartWindowSec: integer('restart_window_sec').notNull().default(300),
    // Desired state: apps with desiredRun=true are started again when the platform boots.
    // Optional GitHub link: pushes to `branch` redeploy the app when autoDeploy is on.
    siteId: text('site_id').references(() => sites.id, { onDelete: 'set null' }),
    repo: text('repo'),
    branch: text('branch').notNull().default('main'),
    autoDeploy: integer('auto_deploy', { mode: 'boolean' }).notNull().default(false),
    deployedSha: text('deployed_sha'),
    desiredRun: integer('desired_run', { mode: 'boolean' }).notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_custom_apps_desired').on(table.desiredRun)]
);

// Builder add-ons. Only Bytecrushed staff change these; customers can only request them.
export const siteAddons = sqliteTable(
  'site_addons',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    addonId: text('addon_id').notNull(), // store | booking | events | blog | jobs
    status: text('status').notNull().default('active'), // active | removed
    stripeItemId: text('stripe_item_id'),
    changedByUserId: text('changed_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [uniqueIndex('idx_site_addons_unique').on(table.siteId, table.addonId)]
);

export const addonRequests = sqliteTable(
  'addon_requests',
  {
    id: text('id').primaryKey(),
    siteId: text('site_id')
      .notNull()
      .references(() => sites.id, { onDelete: 'cascade' }),
    addonId: text('addon_id').notNull(),
    requestedByUserId: text('requested_by_user_id').references(() => user.id, { onDelete: 'set null' }),
    note: text('note').notNull().default(''),
    status: text('status').notNull().default('pending'), // pending | approved | declined
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull()
  },
  (table) => [index('idx_addon_requests_site').on(table.siteId, table.status)]
);
