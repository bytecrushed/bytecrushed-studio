import { eq } from 'drizzle-orm';
import { setHostingDefaults } from '@bytecrushed/hosting';
import { getDb, platformSettings } from '@/db';
import { encryptSecret, decryptSecret } from '@/lib/vault';
import {
  ADDON_MODULES,
  BASE_BUILD_GBP,
  BASE_BUYOUT_GBP,
  BASE_MONTHLY_GBP,
  type AddonModuleConfig,
  type AddonModuleId,
  type PricingConfig
} from '@/lib/pricing';

interface SettingDef {
  isSecret?: boolean;
  env?: string;
  defaultValue: string;
}

export const PLATFORM_SETTING_DEFS = {
  // Website
  'site.appUrl': { env: 'NEXT_PUBLIC_APP_URL', defaultValue: 'http://localhost:3000' },
  'site.canonicalDomain': { defaultValue: '' },
  'site.wwwRedirect': { defaultValue: 'true' },
  'site.contactEmail': { defaultValue: 'hello@bytecrushed.com' },
  'site.contactPhone': { defaultValue: '' },
  'site.notificationEmail': { env: 'ADMIN_EMAIL', defaultValue: 'hello@bytecrushed.com' },
  'site.socialLinksJson': { defaultValue: '{}' },
  'site.ordersOpen': { defaultValue: 'true' },
  'site.enquiriesOpen': { defaultValue: 'true' },
  'site.maintenanceMode': { defaultValue: 'false' },
  'site.maintenanceMessage': {
    defaultValue: 'We are making a few quick improvements and will be back shortly.'
  },
  'site.announcementEnabled': { defaultValue: 'false' },
  'site.announcementText': { defaultValue: '' },
  'site.announcementHref': { defaultValue: '' },
  'site.seoTitle': {
    defaultValue: 'bytecrushed studios — UK Websites, Online Shops & Managed Hosting'
  },
  'site.seoDescription': {
    defaultValue:
      'Custom UK websites and zero-commission online shops from £149 — with fast managed hosting, daily backups, and bytecrushed workspace from £49/month.'
  },
  'site.cfAnalyticsToken': { env: 'NEXT_PUBLIC_CF_ANALYTICS_TOKEN', defaultValue: '' },
  'site.plausibleDomain': { env: 'NEXT_PUBLIC_PLAUSIBLE_DOMAIN', defaultValue: '' },
  'site.umamiScriptUrl': { env: 'NEXT_PUBLIC_UMAMI_SCRIPT_URL', defaultValue: '' },
  'site.umamiWebsiteId': { env: 'NEXT_PUBLIC_UMAMI_WEBSITE_ID', defaultValue: '' },
  'site.turnstileSiteKey': { env: 'NEXT_PUBLIC_CLOUDFLARE_TURNSTILE_SITE_KEY', defaultValue: '' },
  'site.turnstileSecretKey': {
    isSecret: true,
    env: 'CLOUDFLARE_TURNSTILE_SECRET_KEY',
    defaultValue: ''
  },

  // Cloudflare
  'cloudflare.apiToken': { isSecret: true, env: 'CLOUDFLARE_API_TOKEN', defaultValue: '' },
  'cloudflare.accountId': { env: 'CLOUDFLARE_ACCOUNT_ID', defaultValue: '' },
  'cloudflare.tunnelId': { env: 'CLOUDFLARE_TUNNEL_ID', defaultValue: '' },
  'cloudflare.tunnelToken': { isSecret: true, env: 'CLOUDFLARE_TUNNEL_TOKEN', defaultValue: '' },
  'cloudflare.cloudflaredPath': { env: 'CLOUDFLARED_BIN', defaultValue: 'cloudflared' },
  'cloudflare.tunnelAutoStart': { defaultValue: 'true' },
  'cloudflare.platformPort': { env: 'PORT', defaultValue: '3000' },

  // Stripe & Pricing
  'stripe.secretKey': { isSecret: true, env: 'STRIPE_SECRET_KEY', defaultValue: '' },
  'stripe.publishableKey': { env: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY', defaultValue: '' },
  'stripe.webhookSecret': { isSecret: true, env: 'STRIPE_WEBHOOK_SECRET', defaultValue: '' },
  'stripe.platformWebhookSecret': {
    isSecret: true,
    env: 'STRIPE_PLATFORM_WEBHOOK_SECRET',
    defaultValue: ''
  },
  'stripe.connectClientId': { env: 'STRIPE_CONNECT_CLIENT_ID', defaultValue: '' },
  'stripe.starterPriceId': { env: 'STRIPE_STARTER_PRICE_ID', defaultValue: '' },
  'stripe.careEssentialPriceId': { env: 'STRIPE_CARE_ESSENTIAL_PRICE_ID', defaultValue: '' },
  'stripe.careCommercePriceId': { env: 'STRIPE_CARE_COMMERCE_PRICE_ID', defaultValue: '' },
  'stripe.addonPriceId.store': { env: 'STRIPE_ADDON_STORE_PRICE_ID', defaultValue: '' },
  'stripe.addonPriceId.booking': { env: 'STRIPE_ADDON_BOOKING_PRICE_ID', defaultValue: '' },
  'stripe.addonPriceId.events': { env: 'STRIPE_ADDON_EVENTS_PRICE_ID', defaultValue: '' },
  'stripe.addonPriceId.blog': { env: 'STRIPE_ADDON_BLOG_PRICE_ID', defaultValue: '' },
  'stripe.addonPriceId.jobs': { env: 'STRIPE_ADDON_JOBS_PRICE_ID', defaultValue: '' },
  'stripe.gracePeriodDays': { defaultValue: '14' },
  'stripe.autoSuspendEnabled': { defaultValue: 'true' },
  'pricing.baseBuildGbp': { defaultValue: String(BASE_BUILD_GBP) },
  'pricing.baseMonthlyGbp': { defaultValue: String(BASE_MONTHLY_GBP) },
  'pricing.baseBuyoutGbp': { defaultValue: String(BASE_BUYOUT_GBP) },
  'pricing.addonsJson': { defaultValue: '{}' },

  // Services (R2, Backups, Email, Push)
  'r2.accountId': { env: 'R2_ACCOUNT_ID', defaultValue: '' },
  'r2.accessKeyId': { isSecret: true, env: 'R2_ACCESS_KEY_ID', defaultValue: '' },
  'r2.secretAccessKey': { isSecret: true, env: 'R2_SECRET_ACCESS_KEY', defaultValue: '' },
  'r2.publicBucket': { env: 'R2_PUBLIC_BUCKET', defaultValue: '' },
  'r2.privateBucket': { env: 'R2_PRIVATE_BUCKET', defaultValue: '' },
  'r2.publicBaseUrl': { env: 'R2_PUBLIC_BASE_URL', defaultValue: '' },
  'github.appId': { env: 'GITHUB_APP_ID', defaultValue: '' },
  'github.installationId': { env: 'GITHUB_APP_INSTALLATION_ID', defaultValue: '' },
  'github.privateKey': { isSecret: true, env: 'GITHUB_APP_PRIVATE_KEY', defaultValue: '' },
  'github.webhookSecret': { isSecret: true, env: 'GITHUB_WEBHOOK_SECRET', defaultValue: '' },
  'backups.resticPassword': { isSecret: true, env: 'RESTIC_PASSWORD', defaultValue: '' },
  'backups.maxSnapshotsPerSite': { defaultValue: '30' },
  'backups.maxAgeDays': { defaultValue: '30' },
  'email.resendApiKey': { isSecret: true, env: 'RESEND_API_KEY', defaultValue: '' },
  'email.fromAddress': {
    env: 'RESEND_FROM_EMAIL',
    defaultValue: 'bytecrushed <noreply@bytecrushed.com>'
  },
  'push.vapidPublicKey': { env: 'VAPID_PUBLIC_KEY', defaultValue: '' },
  'push.vapidPrivateKey': { isSecret: true, env: 'VAPID_PRIVATE_KEY', defaultValue: '' },
  'push.vapidSubject': { env: 'VAPID_SUBJECT', defaultValue: 'mailto:support@bytecrushed.com' },

  // System (Hosting & Security)
  'hosting.customAppsRoot': { env: 'CUSTOM_APPS_ROOT', defaultValue: '' },
  'hosting.portRangeStart': { defaultValue: '4100' },
  'hosting.portRangeEnd': { defaultValue: '4900' },
  'hosting.idleTimeoutMins': { defaultValue: '15' },
  'hosting.alwaysOnStatuses': { defaultValue: 'active,buyout_grace' },
  'security.betterAuthUrl': { env: 'BETTER_AUTH_URL', defaultValue: '' },
  'security.requireAdmin2fa': { defaultValue: 'true' },
  'security.requireEmailVerification': { env: 'REQUIRE_EMAIL_VERIFICATION', defaultValue: 'false' },
  'security.cfAccessRequired': { env: 'CF_ACCESS_REQUIRED', defaultValue: 'false' },
  'security.cfAccessTeamDomain': { env: 'CF_ACCESS_TEAM_DOMAIN', defaultValue: '' },
  'security.cfAccessAud': { env: 'CF_ACCESS_AUD', defaultValue: '' },
  'security.cfAccessAllowedEmails': { env: 'CF_ACCESS_ALLOWED_EMAILS', defaultValue: '' }
} as const satisfies Record<string, SettingDef>;

export type PlatformSettingKey = keyof typeof PLATFORM_SETTING_DEFS;

function settingAad(key: string): string {
  return `platform:key:${key}`;
}

function readAllDbRows(): Map<string, { value: string; isSecret: boolean; updatedAt: Date }> {
  const map = new Map<string, { value: string; isSecret: boolean; updatedAt: Date }>();
  if (process.env.NEXT_PHASE === 'phase-production-build') {
    return map;
  }
  try {
    const db = getDb();
    const rows = db.select().from(platformSettings).all();
    for (const row of rows) {
      map.set(row.key, {
        value: row.value,
        isSecret: Boolean(row.isSecret),
        updatedAt: row.updatedAt
      });
    }
  } catch {
    // Graceful fallback to env/defaults during build or before DB exists
  }
  return map;
}

export function isValidSettingKey(key: string): key is PlatformSettingKey {
  return Object.prototype.hasOwnProperty.call(PLATFORM_SETTING_DEFS, key);
}

export function isSecretSettingKey(key: PlatformSettingKey): boolean {
  const def: SettingDef = PLATFORM_SETTING_DEFS[key];
  return Boolean(def.isSecret);
}

export function getSetting(key: PlatformSettingKey): string {
  const def: SettingDef = PLATFORM_SETTING_DEFS[key];
  if (process.env.NEXT_PHASE !== 'phase-production-build') {
    try {
      const db = getDb();
      const row = db
        .select()
        .from(platformSettings)
        .where(eq(platformSettings.key, key))
        .get();
      if (row) {
        if (def.isSecret || row.isSecret) {
          try {
            return decryptSecret(row.value, settingAad(key)).trim();
          } catch {
            return '';
          }
        }
        return String(row.value ?? '').trim();
      }
    } catch {
      // Fallback to env/default
    }
  }

  if (def.env && process.env[def.env] !== undefined) {
    return String(process.env[def.env] ?? '').trim();
  }
  return def.defaultValue;
}

export function getBoolSetting(key: PlatformSettingKey): boolean {
  const val = getSetting(key).toLowerCase();
  return val === 'true' || val === '1' || val === 'yes' || val === 'on';
}

export function getNumberSetting(key: PlatformSettingKey, fallback: number): number {
  const raw = getSetting(key);
  const num = Number(raw);
  return Number.isFinite(num) ? num : fallback;
}

export function getJsonSetting<T>(key: PlatformSettingKey, fallback: T): T {
  const raw = getSetting(key);
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function syncHostingDefaultsFromSettings() {
  try {
    const start = Math.max(1025, Math.min(65000, Math.round(getNumberSetting('hosting.portRangeStart', 4100))));
    const end = Math.max(start + 1, Math.min(65534, Math.round(getNumberSetting('hosting.portRangeEnd', 4900))));
    const idleMins = Math.max(1, Math.round(getNumberSetting('hosting.idleTimeoutMins', 15)));
    const statusesRaw = getSetting('hosting.alwaysOnStatuses');
    const alwaysOnStatuses = statusesRaw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setHostingDefaults({
      portRangeStart: start,
      portRangeEnd: end,
      idleTimeoutMs: idleMins * 60 * 1000,
      alwaysOnStatuses: alwaysOnStatuses.length > 0 ? alwaysOnStatuses : ['active', 'buyout_grace']
    });
  } catch {
    // ignore if hosting defaults cannot be set yet
  }
}

export function setPlatformSettings(
  updates: Partial<Record<PlatformSettingKey, string | number | boolean | null>>,
  clearKeys: PlatformSettingKey[] = [],
  actorUserId: string | null = null
): { changedKeys: string[] } {
  const db = getDb();
  const now = new Date();
  const changedKeys: string[] = [];

  for (const key of clearKeys) {
    if (!isValidSettingKey(key)) continue;
    db.delete(platformSettings).where(eq(platformSettings.key, key)).run();
    changedKeys.push(key);
  }

  for (const [rawKey, rawValue] of Object.entries(updates)) {
    if (!isValidSettingKey(rawKey)) continue;
    const key = rawKey as PlatformSettingKey;
    const def: SettingDef = PLATFORM_SETTING_DEFS[key];

    if (rawValue === undefined) continue;

    if (rawValue === null) {
      db.delete(platformSettings).where(eq(platformSettings.key, key)).run();
      changedKeys.push(key);
      continue;
    }

    const strVal = typeof rawValue === 'boolean' ? (rawValue ? 'true' : 'false') : String(rawValue);

    // Never overwrite an existing secret with an empty string
    if (def.isSecret && strVal.trim() === '') {
      continue;
    }

    const storedValue = def.isSecret
      ? encryptSecret(strVal.trim(), settingAad(key))
      : strVal;

    const existing = db
      .select({ key: platformSettings.key })
      .from(platformSettings)
      .where(eq(platformSettings.key, key))
      .get();

    if (existing) {
      db.update(platformSettings)
        .set({
          value: storedValue,
          isSecret: Boolean(def.isSecret),
          updatedByUserId: actorUserId,
          updatedAt: now
        })
        .where(eq(platformSettings.key, key))
        .run();
    } else {
      db.insert(platformSettings)
        .values({
          key,
          value: storedValue,
          isSecret: Boolean(def.isSecret),
          updatedByUserId: actorUserId,
          updatedAt: now
        })
        .run();
    }
    changedKeys.push(key);
  }

  syncHostingDefaultsFromSettings();
  return { changedKeys: Array.from(new Set(changedKeys)) };
}

export interface SecretStatus {
  configured: boolean;
  source: 'db' | 'env' | 'unset';
  updatedAt: string | null;
}

export function getAdminSettingsSnapshot() {
  const rows = readAllDbRows();
  const values: Record<string, string> = {};
  const secrets: Record<string, SecretStatus> = {};

  for (const key of Object.keys(PLATFORM_SETTING_DEFS) as PlatformSettingKey[]) {
    const def: SettingDef = PLATFORM_SETTING_DEFS[key];
    const row = rows.get(key);
    const envVal = def.env ? String(process.env[def.env] ?? '').trim() : '';

    if (def.isSecret) {
      if (row) {
        secrets[key] = {
          configured: true,
          source: 'db',
          updatedAt: row.updatedAt.toISOString()
        };
      } else if (envVal) {
        secrets[key] = {
          configured: true,
          source: 'env',
          updatedAt: null
        };
      } else {
        secrets[key] = {
          configured: false,
          source: 'unset',
          updatedAt: null
        };
      }
    } else if (row) {
      values[key] = String(row.value ?? '');
    } else if (def.env && process.env[def.env] !== undefined) {
      values[key] = envVal;
    } else {
      values[key] = def.defaultValue;
    }
  }

  const stripeKey = getSetting('stripe.secretKey');
  const stripeMode: 'live' | 'test' | 'unset' = !stripeKey
    ? 'unset'
    : stripeKey.startsWith('sk_live_') || stripeKey.startsWith('rk_live_')
      ? 'live'
      : 'test';

  const envPort = Number(process.env.PORT || 3000);
  const detectedPort = Number.isFinite(envPort) && envPort >= 80 && envPort <= 65535 ? Math.round(envPort) : 3000;

  return {
    values,
    secrets,
    meta: {
      stripeMode,
      hasMasterKey: Boolean(process.env.PLATFORM_MASTER_KEY?.trim()),
      hasAuthSecret: Boolean(process.env.BETTER_AUTH_SECRET?.trim()),
      nodeEnv: process.env.NODE_ENV || 'development',
      detectedPort
    }
  };
}

export function normalizeDomainInput(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .replace(/\.$/, '');
}

function isLocalhostUrl(rawUrl: string): boolean {
  const s = String(rawUrl || '').trim().toLowerCase();
  if (!s) return true;
  return s.includes('localhost') || s.includes('127.0.0.1') || s.includes('0.0.0.0');
}

export function applyDomainDerivations(
  domain: string,
  actorUserId: string | null = null,
  options: { preserveExplicitAppUrl?: boolean } = {}
): { domain: string; changedKeys: string[] } {
  const cleanDomain = normalizeDomainInput(domain);
  if (!cleanDomain || !cleanDomain.includes('.') || isLocalhostUrl(cleanDomain)) {
    return { domain: cleanDomain, changedKeys: [] };
  }

  const updates: Partial<Record<PlatformSettingKey, string>> = {
    'site.canonicalDomain': cleanDomain
  };

  if (!options.preserveExplicitAppUrl) {
    const currentAppUrl = getSetting('site.appUrl');
    if (isLocalhostUrl(currentAppUrl)) {
      updates['site.appUrl'] = `https://${cleanDomain}`;
    }
  }

  const currentFrom = getSetting('email.fromAddress');
  if (!currentFrom || currentFrom === 'bytecrushed <noreply@bytecrushed.com>') {
    updates['email.fromAddress'] = `bytecrushed <noreply@${cleanDomain}>`;
  }

  const currentSubject = getSetting('push.vapidSubject');
  if (!currentSubject || currentSubject === 'mailto:support@bytecrushed.com') {
    const contactEmail = getSetting('site.contactEmail');
    updates['push.vapidSubject'] = `mailto:${contactEmail || `hello@${cleanDomain}`}`;
  }

  const { changedKeys } = setPlatformSettings(updates, [], actorUserId);
  return { domain: cleanDomain, changedKeys };
}

export function getRuntimeEnvOverlay(): NodeJS.ProcessEnv {
  const overlay: Record<string, string | undefined> = { ...process.env };
  const mappings: Array<[string, PlatformSettingKey]> = [
    ['CLOUDFLARE_API_TOKEN', 'cloudflare.apiToken'],
    ['CLOUDFLARE_ACCOUNT_ID', 'cloudflare.accountId'],
    ['CLOUDFLARE_TUNNEL_ID', 'cloudflare.tunnelId'],
    ['CLOUDFLARE_TUNNEL_TOKEN', 'cloudflare.tunnelToken'],
    ['R2_ACCOUNT_ID', 'r2.accountId'],
    ['R2_ACCESS_KEY_ID', 'r2.accessKeyId'],
    ['R2_SECRET_ACCESS_KEY', 'r2.secretAccessKey'],
    ['R2_PUBLIC_BUCKET', 'r2.publicBucket'],
    ['R2_PRIVATE_BUCKET', 'r2.privateBucket'],
    ['R2_PUBLIC_BASE_URL', 'r2.publicBaseUrl'],
    ['RESEND_API_KEY', 'email.resendApiKey'],
    ['RESEND_FROM_EMAIL', 'email.fromAddress'],
    ['NEXT_PUBLIC_APP_URL', 'site.appUrl']
  ];
  for (const [envKey, settingKey] of mappings) {
    const val = getSetting(settingKey);
    if (val) overlay[envKey] = val;
  }
  if (!overlay.R2_ACCOUNT_ID && overlay.CLOUDFLARE_ACCOUNT_ID) {
    overlay.R2_ACCOUNT_ID = overlay.CLOUDFLARE_ACCOUNT_ID;
  }
  return overlay as NodeJS.ProcessEnv;
}

export function getEffectivePricing(): PricingConfig {
  const baseBuildGbp = Math.max(0, Math.round(getNumberSetting('pricing.baseBuildGbp', BASE_BUILD_GBP)));
  const baseMonthlyGbp = Math.max(0, Math.round(getNumberSetting('pricing.baseMonthlyGbp', BASE_MONTHLY_GBP)));
  const baseBuyoutGbp = Math.max(0, Math.round(getNumberSetting('pricing.baseBuyoutGbp', BASE_BUYOUT_GBP)));

  const overrides = getJsonSetting<
    Partial<Record<AddonModuleId, { buildGbp?: number; monthlyGbp?: number; buyoutGbp?: number }>>
  >('pricing.addonsJson', {});

  const addons: AddonModuleConfig[] = ADDON_MODULES.map((mod) => {
    const o = overrides?.[mod.id];
    return {
      ...mod,
      buildGbp: Number.isFinite(Number(o?.buildGbp)) && Number(o?.buildGbp) >= 0 ? Math.round(Number(o!.buildGbp)) : mod.buildGbp,
      monthlyGbp:
        Number.isFinite(Number(o?.monthlyGbp)) && Number(o?.monthlyGbp) >= 0
          ? Math.round(Number(o!.monthlyGbp))
          : mod.monthlyGbp,
      buyoutGbp:
        Number.isFinite(Number(o?.buyoutGbp)) && Number(o?.buyoutGbp) >= 0
          ? Math.round(Number(o!.buyoutGbp))
          : mod.buyoutGbp
    };
  });

  return {
    baseBuildGbp,
    baseMonthlyGbp,
    baseBuyoutGbp,
    addons
  };
}

export interface PublicWebsiteConfig {
  appUrl: string;
  canonicalDomain: string;
  contactEmail: string;
  contactPhone: string;
  socialLinks: {
    instagram?: string;
    facebook?: string;
    linkedin?: string;
    x?: string;
  };
  ordersOpen: boolean;
  enquiriesOpen: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementHref: string;
  seoTitle: string;
  seoDescription: string;
  cfAnalyticsToken: string;
  plausibleDomain: string;
  umamiScriptUrl: string;
  umamiWebsiteId: string;
  turnstileSiteKey: string;
  stripeConfigured: boolean;
  pricing: PricingConfig;
}

export function getPublicWebsiteConfig(): PublicWebsiteConfig {
  return {
    appUrl: getSetting('site.appUrl').replace(/\/+$/, '') || 'http://localhost:3000',
    canonicalDomain: getSetting('site.canonicalDomain'),
    contactEmail: getSetting('site.contactEmail'),
    contactPhone: getSetting('site.contactPhone'),
    socialLinks: getJsonSetting('site.socialLinksJson', {}),
    ordersOpen: getBoolSetting('site.ordersOpen'),
    enquiriesOpen: getBoolSetting('site.enquiriesOpen'),
    maintenanceMode: getBoolSetting('site.maintenanceMode'),
    maintenanceMessage: getSetting('site.maintenanceMessage'),
    announcementEnabled: getBoolSetting('site.announcementEnabled'),
    announcementText: getSetting('site.announcementText'),
    announcementHref: getSetting('site.announcementHref'),
    seoTitle: getSetting('site.seoTitle'),
    seoDescription: getSetting('site.seoDescription'),
    cfAnalyticsToken: getSetting('site.cfAnalyticsToken'),
    plausibleDomain: getSetting('site.plausibleDomain'),
    umamiScriptUrl: getSetting('site.umamiScriptUrl'),
    umamiWebsiteId: getSetting('site.umamiWebsiteId'),
    turnstileSiteKey: getSetting('site.turnstileSiteKey'),
    stripeConfigured: Boolean(getSetting('stripe.secretKey')),
    pricing: getEffectivePricing()
  };
}
