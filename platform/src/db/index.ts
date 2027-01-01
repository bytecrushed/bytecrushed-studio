import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { drizzle } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';

const INIT_SQL = `
CREATE TABLE IF NOT EXISTS user (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  email_verified INTEGER NOT NULL DEFAULT 0,
  image TEXT,
  role TEXT NOT NULL DEFAULT 'client',
  two_factor_enabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS session (
  id TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL,
  token TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_session_user ON session(user_id);

CREATE TABLE IF NOT EXISTS account (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  access_token TEXT,
  refresh_token TEXT,
  id_token TEXT,
  access_token_expires_at INTEGER,
  refresh_token_expires_at INTEGER,
  scope TEXT,
  password TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_user ON account(user_id);

CREATE TABLE IF NOT EXISTS verification (
  id TEXT PRIMARY KEY,
  identifier TEXT NOT NULL,
  value TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER,
  updated_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_verification_identifier ON verification(identifier);

CREATE TABLE IF NOT EXISTS two_factor (
  id TEXT PRIMARY KEY,
  secret TEXT NOT NULL,
  backup_codes TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  failed_verification_count INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_two_factor_user ON two_factor(user_id);

CREATE TABLE IF NOT EXISTS sites (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'general',
  status TEXT NOT NULL DEFAULT 'draft',
  staging_passcode_hash TEXT,
  approved_for_launch_at INTEGER,
  approved_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  plan_tier TEXT NOT NULL DEFAULT 'essential',
  stripe_customer_id TEXT,
  stripe_subscription_id TEXT,
  past_due_since INTEGER,
  buyout_paid_at INTEGER,
  buyout_grace_ends_at INTEGER,
  is_template INTEGER NOT NULL DEFAULT 0,
  port INTEGER,
  project_kind TEXT NOT NULL DEFAULT 'builder',
  capability_overrides_json TEXT NOT NULL DEFAULT '{}',
  app_url TEXT,
  custom_monthly_pence INTEGER,
  custom_setup_pence INTEGER,
  custom_buyout_pence INTEGER,
  billing_note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sites_status ON sites(status);

CREATE TABLE IF NOT EXISTS site_memberships (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'owner',
  permissions_json TEXT NOT NULL DEFAULT '["*"]',
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_site_memberships_unique ON site_memberships(site_id, user_id);
CREATE INDEX IF NOT EXISTS idx_site_memberships_user ON site_memberships(user_id);

CREATE TABLE IF NOT EXISTS site_domains (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  zone_id TEXT,
  domain TEXT NOT NULL UNIQUE,
  nameservers_json TEXT NOT NULL DEFAULT '[]',
  ns_verified_at INTEGER,
  resend_domain_id TEXT,
  turnstile_site_key TEXT,
  analytics_site_tag TEXT,
  external_mx_override INTEGER NOT NULL DEFAULT 0,
  email_enabled INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_site_domains_site ON site_domains(site_id);

CREATE TABLE IF NOT EXISTS site_secrets (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  key_name TEXT NOT NULL,
  ciphertext TEXT NOT NULL,
  updated_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_site_secrets_unique ON site_secrets(site_id, key_name);

CREATE TABLE IF NOT EXISTS claim_tokens (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  invited_email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner',
  permissions_json TEXT NOT NULL DEFAULT '["*"]',
  plan_tier TEXT NOT NULL DEFAULT 'essential',
  expires_at INTEGER NOT NULL,
  claimed_at INTEGER,
  claimed_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  created_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_claim_tokens_site ON claim_tokens(site_id);

CREATE TABLE IF NOT EXISTS enquiries (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  business_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  package_interest TEXT NOT NULL DEFAULT 'custom',
  budget TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_enquiries_status ON enquiries(status);

CREATE TABLE IF NOT EXISTS project_orders (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  site_id TEXT REFERENCES sites(id) ON DELETE SET NULL,
  site_slug TEXT,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'trade',
  preset_id TEXT NOT NULL DEFAULT 'swiss-minimal',
  brand_color TEXT NOT NULL DEFAULT '',
  domain_preference TEXT NOT NULL DEFAULT '',
  email_seats_standard INTEGER NOT NULL DEFAULT 0,
  email_seats_pro INTEGER NOT NULL DEFAULT 0,
  current_email_provider TEXT NOT NULL DEFAULT '',
  business_summary TEXT NOT NULL DEFAULT '',
  selected_modules_json TEXT NOT NULL DEFAULT '[]',
  custom_request TEXT NOT NULL DEFAULT '',
  plan_tier TEXT NOT NULL DEFAULT 'essential',
  build_price_gbp INTEGER NOT NULL DEFAULT 149,
  monthly_price_gbp INTEGER NOT NULL DEFAULT 49,
  due_today_gbp INTEGER NOT NULL DEFAULT 198,
  buyout_price_gbp INTEGER NOT NULL DEFAULT 395,
  payment_status TEXT NOT NULL DEFAULT 'reserved',
  payment_mode TEXT NOT NULL DEFAULT 'invoice_reservation',
  stripe_session_id TEXT,
  claim_url TEXT,
  notes TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_project_orders_user ON project_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_project_orders_email ON project_orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_project_orders_status ON project_orders(payment_status);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_push_user ON push_subscriptions(user_id);

CREATE TABLE IF NOT EXISTS backups (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  source TEXT NOT NULL DEFAULT 'manual',
  created_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_backups_site ON backups(site_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  site_id TEXT REFERENCES sites(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  ip_address TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  is_secret INTEGER NOT NULL DEFAULT 0,
  updated_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS studio_messages (
  id TEXT PRIMARY KEY,
  site_id TEXT REFERENCES sites(id) ON DELETE CASCADE,
  order_id TEXT REFERENCES project_orders(id) ON DELETE CASCADE,
  sender_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  body TEXT NOT NULL,
  read_by_admin_at INTEGER,
  read_by_client_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_studio_messages_site ON studio_messages(site_id, created_at);
CREATE INDEX IF NOT EXISTS idx_studio_messages_order ON studio_messages(order_id, created_at);

CREATE TABLE IF NOT EXISTS email_domains (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  site_domain_id TEXT REFERENCES site_domains(id) ON DELETE SET NULL,
  domain TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL DEFAULT 'simulated',
  provider_domain_id TEXT,
  cluster TEXT NOT NULL DEFAULT 'a',
  status TEXT NOT NULL DEFAULT 'pending_dns',
  dkim_selector TEXT NOT NULL DEFAULT 'bcmail',
  dkim_public_txt TEXT,
  webmail_url TEXT NOT NULL DEFAULT 'https://webmail.bytecrushed.com',
  detected_provider TEXT NOT NULL DEFAULT 'none',
  dns_snapshot_json TEXT NOT NULL DEFAULT '{}',
  mx_cutover_at INTEGER,
  mx_reverted_at INTEGER,
  email_grace_ends_at INTEGER,
  buyout_keep_email INTEGER NOT NULL DEFAULT 0,
  stripe_email_item_standard_id TEXT,
  stripe_email_item_pro_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_domains_site ON email_domains(site_id);
CREATE INDEX IF NOT EXISTS idx_email_domains_status ON email_domains(status);

CREATE TABLE IF NOT EXISTS mailboxes (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  email_domain_id TEXT NOT NULL REFERENCES email_domains(id) ON DELETE CASCADE,
  local_part TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  tier TEXT NOT NULL DEFAULT 'standard',
  quota_mb INTEGER NOT NULL DEFAULT 10240,
  status TEXT NOT NULL DEFAULT 'active',
  suspended_at INTEGER,
  grace_deletes_at INTEGER,
  stripe_subscription_item_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mailboxes_site ON mailboxes(site_id);
CREATE INDEX IF NOT EXISTS idx_mailboxes_domain ON mailboxes(email_domain_id);
CREATE INDEX IF NOT EXISTS idx_mailboxes_status ON mailboxes(status);

CREATE TABLE IF NOT EXISTS email_aliases (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  email_domain_id TEXT NOT NULL REFERENCES email_domains(id) ON DELETE CASCADE,
  source_local_part TEXT NOT NULL,
  source_email TEXT NOT NULL UNIQUE,
  targets_json TEXT NOT NULL DEFAULT '[]',
  is_catch_all INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_aliases_site ON email_aliases(site_id);
CREATE INDEX IF NOT EXISTS idx_email_aliases_domain ON email_aliases(email_domain_id);

CREATE TABLE IF NOT EXISTS email_migrations (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  email_domain_id TEXT NOT NULL REFERENCES email_domains(id) ON DELETE CASCADE,
  mailbox_id TEXT REFERENCES mailboxes(id) ON DELETE SET NULL,
  source_provider TEXT NOT NULL DEFAULT 'custom',
  source_host TEXT NOT NULL,
  source_port INTEGER NOT NULL DEFAULT 993,
  source_username TEXT NOT NULL,
  vault_secret_key TEXT,
  phase TEXT NOT NULL DEFAULT 'pre_sync',
  status TEXT NOT NULL DEFAULT 'queued',
  provider_job_id TEXT,
  migrated_count INTEGER NOT NULL DEFAULT 0,
  skipped_count INTEGER NOT NULL DEFAULT 0,
  error_count INTEGER NOT NULL DEFAULT 0,
  errors_json TEXT NOT NULL DEFAULT '[]',
  scheduled_for INTEGER,
  started_at INTEGER,
  completed_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_email_migrations_site ON email_migrations(site_id);
CREATE INDEX IF NOT EXISTS idx_email_migrations_domain ON email_migrations(email_domain_id);
CREATE INDEX IF NOT EXISTS idx_email_migrations_status ON email_migrations(status);
CREATE TABLE IF NOT EXISTS custom_apps (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  project_dir TEXT NOT NULL,
  start_command TEXT NOT NULL,
  build_command TEXT,
  health_path TEXT NOT NULL DEFAULT '/api/health',
  node_version TEXT NOT NULL,
  port INTEGER,
  restart_burst INTEGER NOT NULL DEFAULT 5,
  restart_window_sec INTEGER NOT NULL DEFAULT 300,
  repo TEXT,
  branch TEXT NOT NULL DEFAULT 'main',
  auto_deploy INTEGER NOT NULL DEFAULT 0,
  deployed_sha TEXT,
  desired_run INTEGER NOT NULL DEFAULT 0,
  site_id TEXT REFERENCES sites(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_custom_apps_desired ON custom_apps(desired_run);
CREATE TABLE IF NOT EXISTS site_addons (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  addon_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  stripe_item_id TEXT,
  changed_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_site_addons_unique ON site_addons(site_id, addon_id);
CREATE TABLE IF NOT EXISTS addon_requests (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  addon_id TEXT NOT NULL,
  requested_by_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_addon_requests_site ON addon_requests(site_id, status);
`;

export function resolvePlatformDbPath(): string {
  if (process.env.PLATFORM_DB_PATH) {
    return path.resolve(process.env.PLATFORM_DB_PATH);
  }
  const cwd = process.cwd();
  const base = path.basename(cwd) === 'platform' ? path.resolve(cwd, '..') : cwd;
  return path.join(base, 'data', 'bytecrushed.db');
}

const globalForDb = globalThis as unknown as {
  __bcSqlite?: Database.Database;
  __bcDb?: ReturnType<typeof drizzle<typeof schema>>;
};

/** Idempotent data backfills for the unified project model. */
function backfillProjectModel(sqlite: Database.Database) {
  // Order modules become explicit add-on rows (staff-managed from here on).
  sqlite.exec(`
    INSERT OR IGNORE INTO site_addons (id, site_id, addon_id, status, created_at, updated_at)
    SELECT 'sad_' || o.site_id || '_' || j.value, o.site_id, j.value, 'active', o.created_at, o.updated_at
    FROM project_orders o, json_each(o.selected_modules_json) j
    WHERE o.site_id IS NOT NULL AND j.type = 'text'
      AND j.value IN ('store', 'booking', 'events', 'blog', 'jobs')
      AND EXISTS (SELECT 1 FROM sites s WHERE s.id = o.site_id)
  `);
  // Apps registered under a site's slug are that site's runtime.
  sqlite.exec(`
    UPDATE custom_apps SET site_id = (SELECT s.id FROM sites s WHERE s.slug = custom_apps.slug)
    WHERE site_id IS NULL AND EXISTS (SELECT 1 FROM sites s WHERE s.slug = custom_apps.slug)
  `);
}

export function getSqlite(): Database.Database {
  if (!globalForDb.__bcSqlite) {
    const dbPath = resolvePlatformDbPath();
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const sqlite = new Database(dbPath);
    sqlite.pragma('journal_mode = WAL');
    sqlite.pragma('foreign_keys = ON');
    sqlite.exec(INIT_SQL);
    // Safe additive column checks for existing DBs
    const claimCols = sqlite.prepare('PRAGMA table_info(claim_tokens)').all() as Array<{ name: string }>;
    if (!claimCols.some((c) => c.name === 'permissions_json')) {
      sqlite.exec(`ALTER TABLE claim_tokens ADD COLUMN permissions_json TEXT NOT NULL DEFAULT '["*"]'`);
    }
    const domainCols = sqlite.prepare('PRAGMA table_info(site_domains)').all() as Array<{ name: string }>;
    if (!domainCols.some((c) => c.name === 'external_mx_override')) {
      sqlite.exec(`ALTER TABLE site_domains ADD COLUMN external_mx_override INTEGER NOT NULL DEFAULT 0`);
    }
    if (!domainCols.some((c) => c.name === 'email_enabled')) {
      sqlite.exec(`ALTER TABLE site_domains ADD COLUMN email_enabled INTEGER NOT NULL DEFAULT 0`);
    }
    const orderCols = sqlite.prepare('PRAGMA table_info(project_orders)').all() as Array<{ name: string }>;
    if (!orderCols.some((c) => c.name === 'email_seats_standard')) {
      sqlite.exec(`ALTER TABLE project_orders ADD COLUMN email_seats_standard INTEGER NOT NULL DEFAULT 0`);
    }
    if (!orderCols.some((c) => c.name === 'email_seats_pro')) {
      sqlite.exec(`ALTER TABLE project_orders ADD COLUMN email_seats_pro INTEGER NOT NULL DEFAULT 0`);
    }
    if (!orderCols.some((c) => c.name === 'current_email_provider')) {
      sqlite.exec(`ALTER TABLE project_orders ADD COLUMN current_email_provider TEXT NOT NULL DEFAULT ''`);
    }
    const siteCols = sqlite.prepare('PRAGMA table_info(sites)').all() as Array<{ name: string }>;
    const siteAdds: Array<[string, string]> = [
      ['project_kind', "TEXT NOT NULL DEFAULT 'builder'"],
      ['capability_overrides_json', "TEXT NOT NULL DEFAULT '{}'"],
      ['app_url', 'TEXT'],
      ['custom_monthly_pence', 'INTEGER'],
      ['custom_setup_pence', 'INTEGER'],
      ['custom_buyout_pence', 'INTEGER'],
      ['billing_note', 'TEXT']
    ];
    for (const [name, ddl] of siteAdds) {
      if (!siteCols.some((c) => c.name === name)) sqlite.exec(`ALTER TABLE sites ADD COLUMN ${name} ${ddl}`);
    }
    const appCols = sqlite.prepare('PRAGMA table_info(custom_apps)').all() as Array<{ name: string }>;
    const appAdds: Array<[string, string]> = [
      ['repo', 'TEXT'],
      ['branch', "TEXT NOT NULL DEFAULT 'main'"],
      ['auto_deploy', 'INTEGER NOT NULL DEFAULT 0'],
      ['deployed_sha', 'TEXT'],
      ['site_id', 'TEXT REFERENCES sites(id) ON DELETE SET NULL']
    ];
    for (const [name, ddl] of appAdds) {
      if (!appCols.some((c) => c.name === name)) sqlite.exec(`ALTER TABLE custom_apps ADD COLUMN ${name} ${ddl}`);
    }
    backfillProjectModel(sqlite);
    globalForDb.__bcSqlite = sqlite;
  }
  return globalForDb.__bcSqlite;
}

export function getDb() {
  if (!globalForDb.__bcDb) {
    globalForDb.__bcDb = drizzle(getSqlite(), { schema });
  }
  return globalForDb.__bcDb;
}

export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === 'function' ? value.bind(instance) : value;
  }
});

export * from './schema';
