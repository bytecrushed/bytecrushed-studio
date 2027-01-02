'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  CheckCircle2,
  Cloud,
  Copy,
  CreditCard,
  Globe,
  HardDrive,
  Link2,
  Loader2,
  Mail,
  Save,
  Shield,
  Sparkles,
  Zap
} from 'lucide-react';
import { toast } from 'sonner';
import { BC_SPRING } from '@/components/motion/MotionPrimitives';
import { ADDON_MODULES, type AddonModuleId } from '@/lib/pricing';
import {
  AdvancedDisclosure,
  Field,
  SecretField,
  ToggleRow,
  type CloudflaredStatus,
  type SecretStatus,
  type SettingsApiResponse,
  type SettingsSnapshot
} from '@/components/GlobalSettingsShared';
import { GlobalCloudflarePanel, GlobalDomainsPanel } from '@/components/GlobalCloudflarePanels';
import { GlobalSystemPanel } from '@/components/GlobalSystemPanel';

type GlobalSettingsTab = 'website' | 'cloudflare' | 'domains' | 'stripe' | 'services' | 'system';

const SUB_TABS: Array<{ id: GlobalSettingsTab; label: string; icon: any }> = [
  { id: 'website', label: 'Website', icon: Globe },
  { id: 'cloudflare', label: 'Cloudflare', icon: Cloud },
  { id: 'domains', label: 'Domains', icon: Link2 },
  { id: 'stripe', label: 'Stripe', icon: CreditCard },
  { id: 'services', label: 'Services', icon: HardDrive },
  { id: 'system', label: 'System', icon: Shield }
];

const EMPTY_CLOUDFLARED: CloudflaredStatus = {
  installed: false,
  version: null,
  binary: 'cloudflared',
  hasToken: false,
  state: 'stopped',
  pid: null,
  startedAt: null,
  lastError: null,
  logs: []
};

export function AdminGlobalSettings({
  onFleetRefresh
}: {
  onFleetRefresh?: () => void;
}) {
  const [tab, setTab] = useState<GlobalSettingsTab>('website');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [secrets, setSecrets] = useState<Record<string, SecretStatus>>({});
  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({});
  const [clearSecrets, setClearSecrets] = useState<Set<string>>(new Set());
  const [meta, setMeta] = useState<SettingsApiResponse['meta']>({
    stripeMode: 'unset',
    hasMasterKey: false,
    hasAuthSecret: false,
    nodeEnv: 'development',
    detectedPort: 3000,
    vapidConfigured: true
  });
  const [cloudflared, setCloudflared] = useState<CloudflaredStatus>(EMPTY_CLOUDFLARED);
  const [webhooks, setWebhooks] = useState({ platformBilling: '', stripeConnect: '' });
  const [stripeWebhookStatus, setStripeWebhookStatus] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [testEmailTo, setTestEmailTo] = useState('');

  const applySnapshot = useCallback(
    (snapshot: SettingsSnapshot, opts?: { clearSecretInputKeys?: string[] }) => {
      if (snapshot.values) setValues(snapshot.values);
      if (snapshot.secrets) setSecrets(snapshot.secrets);
      if (snapshot.meta) setMeta((prev) => ({ ...prev, ...snapshot.meta }));
      if (opts?.clearSecretInputKeys?.length) {
        setSecretInputs((prev) => {
          const next = { ...prev };
          for (const key of opts.clearSecretInputKeys!) delete next[key];
          return next;
        });
        setClearSecrets((prev) => {
          const next = new Set(prev);
          for (const key of opts.clearSecretInputKeys!) next.delete(key);
          return next;
        });
      }
      setDirty(false);
    },
    []
  );

  const loadSettings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/settings');
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not load global settings');
      setValues(out.values || {});
      setSecrets(out.secrets || {});
      setMeta(out.meta);
      setCloudflared(out.cloudflared || EMPTY_CLOUDFLARED);
      setWebhooks(out.webhooks || { platformBilling: '', stripeConnect: '' });
      setTestEmailTo((prev) => prev || out.values?.['site.notificationEmail'] || '');
      setSecretInputs({});
      setClearSecrets(new Set());
      setDirty(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Load failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  function setVal(key: string, value: string) {
    setDirty(true);
    setValues((prev) => ({ ...prev, [key]: value }));
  }

  function setSecretInput(key: string, value: string) {
    setDirty(true);
    setSecretInputs((prev) => ({ ...prev, [key]: value }));
    if (value) {
      setClearSecrets((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  function toggleClearSecret(key: string) {
    setDirty(true);
    setClearSecrets((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function saveSettings(confirmZeroTrustOverride = false) {
    setSaving(true);
    try {
      const payloadValues: Record<string, string> = { ...values };
      for (const [k, v] of Object.entries(secretInputs)) {
        if (v.trim()) payloadValues[k] = v.trim();
      }
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          values: payloadValues,
          clearSecrets: Array.from(clearSecrets),
          confirmZeroTrustOverride
        })
      });
      const out = await res.json();
      if (!res.ok) {
        if (out.code === 'ZERO_TRUST_LOCKOUT_WARNING') {
          const proceed = window.confirm(`${out.error}\n\nEnable anyway?`);
          if (proceed) {
            await saveSettings(true);
          }
          return;
        }
        throw new Error(out.error || 'Could not save settings');
      }
      setValues(out.values || {});
      setSecrets(out.secrets || {});
      setMeta(out.meta);
      setCloudflared(out.cloudflared || EMPTY_CLOUDFLARED);
      setWebhooks(out.webhooks || webhooks);
      setSecretInputs({});
      setClearSecrets(new Set());
      setDirty(false);
      toast.success(`Saved (${out.changedKeys.length} updated)`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  async function runAction(action: string, extra: Record<string, any> = {}) {
    setActionBusy(action);
    try {
      const res = await fetch('/api/admin/settings/actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...extra })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Action failed');

      if (action === 'test-stripe') {
        const r = out.result;
        if (!r.ok) toast.error(r.message || 'Stripe not connected');
        else toast.success(`Stripe ${r.mode.toUpperCase()} · ${r.name}`);
      } else if (action === 'stripe-auto-setup') {
        if (out.snapshot) applySnapshot(out.snapshot, { clearSecretInputKeys: ['stripe.secretKey'] });
        if (out.webhooks) setWebhooks(out.webhooks);
        setStripeWebhookStatus(out.webhookStatus || null);
        if (out.webhookStatus === 'created') {
          toast.success(`Stripe ${out.mode.toUpperCase()} connected & webhook created`);
        } else if (out.webhookStatus === 'configured') {
          toast.success(`Stripe ${out.mode.toUpperCase()} connected · webhook active`);
        } else if (out.webhookStatus === 'exists_on_stripe') {
          toast.warning('Connected, but webhook exists without stored secret. Click Recreate to rotate.');
        } else {
          toast.info(`Stripe ${out.mode.toUpperCase()} connected (set HTTPS Primary Domain to auto-register webhook)`);
        }
      } else if (action === 'cloudflare-provision-web-extras') {
        if (out.snapshot) applySnapshot(out.snapshot, { clearSecretInputKeys: ['site.turnstileSecretKey'] });
        if (out.warnings?.length) toast.warning(`Partial setup: ${out.warnings.join('; ')}`);
        else toast.success(`Provisioned Turnstile & Analytics for ${out.domain}`);
      } else if (action === 'cloudflare-provision-r2-buckets') {
        if (out.snapshot) applySnapshot(out.snapshot);
        const created = out.result?.created || [];
        toast.success(
          out.result?.mode === 'simulated'
            ? 'R2 bucket names saved (connect Cloudflare to auto-create live)'
            : created.length > 0
              ? `Created R2 bucket(s): ${created.join(', ')}`
              : 'R2 buckets already exist & linked'
        );
      } else if (action === 'test-r2') {
        const r = out.result;
        toast.success(r.mode === 'live' ? `R2 connected · ${r.bucket}` : 'R2 simulated (local mirror ready)');
      } else if (action === 'email-auto-setup') {
        if (out.snapshot) applySnapshot(out.snapshot, { clearSecretInputKeys: ['email.resendApiKey'] });
        const r = out.resend;
        if (r?.mode === 'key_only') {
          toast.success(`Resend API key verified (${r.domainsCount || 0} domain(s) in Resend). Pick a Platform Domain to auto-sync DNS.`);
        } else if (r?.verified) {
          toast.success(`Resend verified · ${r.domain} DNS synced${r.reused ? ' (reused existing)' : ''}`);
        } else {
          toast.info(`Resend DNS synced for ${r?.domain || 'domain'} · verification pending`);
        }
      } else if (action === 'test-email') {
        const r = out.result;
        toast.success(
          r.provider === 'resend' ? `Sent via Resend to ${r.to}` : `Logged (Resend key not set)`
        );
      } else if (action === 'generate-vapid') {
        setVal('push.vapidPublicKey', out.result.publicKey);
        setSecrets((prev) => ({
          ...prev,
          'push.vapidPrivateKey': { configured: true, source: 'db', updatedAt: new Date().toISOString() }
        }));
        setMeta((prev) => ({ ...prev, vapidConfigured: true }));
        toast.success('Rotated & saved VAPID keypair');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setActionBusy(null);
    }
  }

  async function runBillingSweep() {
    setActionBusy('sweep');
    try {
      const res = await fetch('/api/admin/billing/lifecycle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'evaluate' })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Sweep failed');
      toast.success(
        `Sweep done: ${(out.suspendedSlugs || []).length} suspended, ${(out.handedOffSlugs || []).length} handed off`
      );
      onFleetRefresh?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Sweep failed');
    } finally {
      setActionBusy(null);
    }
  }

  const socialLinks = useMemo(() => {
    try {
      return JSON.parse(values['site.socialLinksJson'] || '{}') as Record<string, string>;
    } catch {
      return {};
    }
  }, [values]);

  const socialCount = useMemo(
    () => Object.values(socialLinks).filter((v) => String(v || '').trim()).length,
    [socialLinks]
  );

  function setSocial(key: string, val: string) {
    setVal('site.socialLinksJson', JSON.stringify({ ...socialLinks, [key]: val }));
  }

  const addonOverrides = useMemo(() => {
    try {
      return JSON.parse(values['pricing.addonsJson'] || '{}') as Partial<
        Record<AddonModuleId, { buildGbp?: number; monthlyGbp?: number; buyoutGbp?: number }>
      >;
    } catch {
      return {};
    }
  }, [values]);

  function setAddonPrice(id: AddonModuleId, field: 'buildGbp' | 'monthlyGbp' | 'buyoutGbp', raw: string) {
    const num = Math.max(0, Math.round(Number(raw || 0)));
    setVal(
      'pricing.addonsJson',
      JSON.stringify({
        ...addonOverrides,
        [id]: { ...(addonOverrides[id] || {}), [field]: num }
      })
    );
  }

  const primaryDomain = (values['site.canonicalDomain'] || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const hasCfToken = Boolean(secrets['cloudflare.apiToken']?.configured);
  const hasStripeKey = Boolean(secrets['stripe.secretKey']?.configured || secretInputs['stripe.secretKey']?.trim());
  const hasEmailKey = Boolean(secrets['email.resendApiKey']?.configured);
  const hasTurnstile = Boolean(values['site.turnstileSiteKey'] && secrets['site.turnstileSecretKey']?.configured);
  const hasCfAnalytics = Boolean(values['site.cfAnalyticsToken']);
  const derivedSubject =
    values['push.vapidSubject'] && values['push.vapidSubject'] !== 'mailto:support@bytecrushed.com'
      ? values['push.vapidSubject']
      : values['site.contactEmail']
        ? `mailto:${values['site.contactEmail']}`
        : 'mailto:support@bytecrushed.com';

  const setupItems: Array<{ label: string; tab: GlobalSettingsTab; ok: boolean; detail: string }> = [
    {
      label: 'Cloudflare',
      tab: 'cloudflare',
      ok: hasCfToken && cloudflared.hasToken,
      detail: cloudflared.state === 'running' ? 'running' : hasCfToken ? 'partial' : 'unset'
    },
    {
      label: 'Domain',
      tab: 'domains',
      ok: Boolean(primaryDomain),
      detail: primaryDomain || 'unset'
    },
    {
      label: 'Stripe',
      tab: 'stripe',
      ok: meta.stripeMode !== 'unset',
      detail: meta.stripeMode === 'unset' ? 'unset' : meta.stripeMode
    },
    {
      label: 'Email',
      tab: 'services',
      ok: hasEmailKey,
      detail: hasEmailKey ? 'resend' : 'log only'
    }
  ];

  if (loading) {
    return (
      <div className="bc-surface flex min-h-[320px] items-center justify-center rounded-2xl">
        <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs Header Bar */}
      <div className="bc-surface flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 pt-2 sm:px-5">
        <nav aria-label="Global settings" className="flex items-center gap-1 overflow-x-auto">
          {SUB_TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative inline-flex cursor-pointer items-center gap-1.5 px-3 pb-2.5 pt-1.5 text-xs font-semibold transition-colors ${
                  active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                {t.label}
                {active ? (
                  <motion.span
                    layoutId="bc-admin-global-settings-pill"
                    transition={BC_SPRING}
                    className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--accent)]"
                  />
                ) : null}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          disabled={saving}
          onClick={() => saveSettings(false)}
          className="bc-btn-primary mb-2 !px-3 !py-1.5 !text-xs"
        >
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          <span>{saving ? 'Saving' : 'Save'}</span>
          {dirty && !saving ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
        </button>
      </div>

      {/* Quick Setup Status Bar */}
      <div className="flex flex-wrap items-center gap-2">
        {setupItems.map((item) => (
          <button
            key={item.label}
            type="button"
            onClick={() => setTab(item.tab)}
            className="bc-surface inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1 text-[11px] transition-colors hover:border-[var(--accent)]"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                item.ok ? 'bg-[var(--success)]' : 'bg-[var(--warning)]'
              }`}
            />
            <span className="font-semibold text-[var(--ink)]">{item.label}</span>
            <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">{item.detail}</span>
          </button>
        ))}
      </div>

      {/* WEBSITE */}
      {tab === 'website' ? (
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="bc-surface space-y-3.5 rounded-2xl p-5 lg:col-span-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Globe className="h-3.5 w-3.5 text-[var(--accent-text)]" />
              <span>Identity &amp; Contact</span>
            </div>
            <Field
              label="Primary Domain"
              hint={primaryDomain ? `https://${primaryDomain}` : 'auto-sets URL & email'}
            >
              <input
                value={values['site.canonicalDomain'] || ''}
                onChange={(e) => setVal('site.canonicalDomain', e.target.value)}
                placeholder="bytecrushed.com"
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Contact Email">
                <input
                  type="email"
                  value={values['site.contactEmail'] || ''}
                  onChange={(e) => setVal('site.contactEmail', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <Field label="Contact Phone">
                <input
                  value={values['site.contactPhone'] || ''}
                  onChange={(e) => setVal('site.contactPhone', e.target.value)}
                  placeholder="01234 567890"
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
            </div>
            <Field label="Notification Inbox" hint="enquiries & alerts">
              <input
                type="email"
                value={values['site.notificationEmail'] || ''}
                onChange={(e) => setVal('site.notificationEmail', e.target.value)}
                className="bc-input !py-1.5 !text-xs"
              />
            </Field>

            <AdvancedDisclosure
              title="Social Links"
              summary={socialCount > 0 ? `${socialCount} set` : 'optional'}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Instagram">
                  <input
                    value={socialLinks.instagram || ''}
                    onChange={(e) => setSocial('instagram', e.target.value)}
                    placeholder="https://instagram.com/..."
                    className="bc-input !py-1.5 !text-xs"
                  />
                </Field>
                <Field label="Facebook">
                  <input
                    value={socialLinks.facebook || ''}
                    onChange={(e) => setSocial('facebook', e.target.value)}
                    placeholder="https://facebook.com/..."
                    className="bc-input !py-1.5 !text-xs"
                  />
                </Field>
                <Field label="LinkedIn">
                  <input
                    value={socialLinks.linkedin || ''}
                    onChange={(e) => setSocial('linkedin', e.target.value)}
                    placeholder="https://linkedin.com/..."
                    className="bc-input !py-1.5 !text-xs"
                  />
                </Field>
                <Field label="X">
                  <input
                    value={socialLinks.x || ''}
                    onChange={(e) => setSocial('x', e.target.value)}
                    placeholder="https://x.com/..."
                    className="bc-input !py-1.5 !text-xs"
                  />
                </Field>
              </div>
            </AdvancedDisclosure>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div className="bc-surface space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                <Zap className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>Availability &amp; Banner</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <ToggleRow
                  label="Orders open"
                  checked={values['site.ordersOpen'] === 'true'}
                  onChange={(v) => setVal('site.ordersOpen', v ? 'true' : 'false')}
                />
                <ToggleRow
                  label="Enquiries open"
                  checked={values['site.enquiriesOpen'] === 'true'}
                  onChange={(v) => setVal('site.enquiriesOpen', v ? 'true' : 'false')}
                />
              </div>
              <ToggleRow
                label="Maintenance mode (public site only)"
                checked={values['site.maintenanceMode'] === 'true'}
                onChange={(v) => setVal('site.maintenanceMode', v ? 'true' : 'false')}
              />
              {values['site.maintenanceMode'] === 'true' ? (
                <Field label="Maintenance Message">
                  <textarea
                    rows={2}
                    value={values['site.maintenanceMessage'] || ''}
                    onChange={(e) => setVal('site.maintenanceMessage', e.target.value)}
                    className="bc-input !py-1.5 !text-xs"
                  />
                </Field>
              ) : null}
              <ToggleRow
                label="Announcement banner"
                checked={values['site.announcementEnabled'] === 'true'}
                onChange={(v) => setVal('site.announcementEnabled', v ? 'true' : 'false')}
              />
              {values['site.announcementEnabled'] === 'true' ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Banner Text">
                    <input
                      value={values['site.announcementText'] || ''}
                      onChange={(e) => setVal('site.announcementText', e.target.value)}
                      placeholder="Booking slots open for Jan"
                      className="bc-input !py-1.5 !text-xs"
                    />
                  </Field>
                  <Field label="Banner Link">
                    <input
                      value={values['site.announcementHref'] || ''}
                      onChange={(e) => setVal('site.announcementHref', e.target.value)}
                      placeholder="/start"
                      className="bc-input !py-1.5 font-mono-label !text-xs"
                    />
                  </Field>
                </div>
              ) : null}
            </div>

            <div className="bc-surface space-y-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>SEO, Analytics &amp; Turnstile</span>
                </div>
                <button
                  type="button"
                  disabled={actionBusy === 'cloudflare-provision-web-extras'}
                  onClick={() => runAction('cloudflare-provision-web-extras')}
                  className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                >
                  {actionBusy === 'cloudflare-provision-web-extras' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Cloud className="h-3 w-3" />
                  )}
                  Provision via Cloudflare
                </button>
              </div>
              <Field label="Default Meta Title">
                <input
                  value={values['site.seoTitle'] || ''}
                  onChange={(e) => setVal('site.seoTitle', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <Field label="Default Meta Description">
                <textarea
                  rows={2}
                  value={values['site.seoDescription'] || ''}
                  onChange={(e) => setVal('site.seoDescription', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span
                  className={`rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label ${
                    hasTurnstile ? 'text-[var(--success)]' : 'text-[var(--ink-subtle)]'
                  }`}
                >
                  Turnstile: {hasTurnstile ? 'active' : 'unset'}
                </span>
                <span
                  className={`rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label ${
                    hasCfAnalytics ? 'text-[var(--success)]' : 'text-[var(--ink-subtle)]'
                  }`}
                >
                  CF Analytics: {hasCfAnalytics ? 'active' : 'unset'}
                </span>
              </div>

              <AdvancedDisclosure title="Advanced (URL, Analytics & Keys)">
                <Field label="Public App URL Override" hint="auto-derived from domain">
                  <input
                    value={values['site.appUrl'] || ''}
                    onChange={(e) => setVal('site.appUrl', e.target.value)}
                    placeholder="https://bytecrushed.com"
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="CF Analytics Token">
                    <input
                      value={values['site.cfAnalyticsToken'] || ''}
                      onChange={(e) => setVal('site.cfAnalyticsToken', e.target.value)}
                      className="bc-input !py-1.5 font-mono-label !text-xs"
                    />
                  </Field>
                  <Field label="Plausible Domain">
                    <input
                      value={values['site.plausibleDomain'] || ''}
                      onChange={(e) => setVal('site.plausibleDomain', e.target.value)}
                      className="bc-input !py-1.5 font-mono-label !text-xs"
                    />
                  </Field>
                  <Field label="Umami Script URL">
                    <input
                      value={values['site.umamiScriptUrl'] || ''}
                      onChange={(e) => setVal('site.umamiScriptUrl', e.target.value)}
                      className="bc-input !py-1.5 font-mono-label !text-xs"
                    />
                  </Field>
                  <Field label="Umami Website ID">
                    <input
                      value={values['site.umamiWebsiteId'] || ''}
                      onChange={(e) => setVal('site.umamiWebsiteId', e.target.value)}
                      className="bc-input !py-1.5 font-mono-label !text-xs"
                    />
                  </Field>
                  <Field label="Turnstile Site Key">
                    <input
                      value={values['site.turnstileSiteKey'] || ''}
                      onChange={(e) => setVal('site.turnstileSiteKey', e.target.value)}
                      className="bc-input !py-1.5 font-mono-label !text-xs"
                    />
                  </Field>
                  <SecretField
                    label="Turnstile Secret"
                    settingKey="site.turnstileSecretKey"
                    value={secretInputs['site.turnstileSecretKey'] || ''}
                    status={secrets['site.turnstileSecretKey']}
                    markedClear={clearSecrets.has('site.turnstileSecretKey')}
                    onChange={(v) => setSecretInput('site.turnstileSecretKey', v)}
                    onToggleClear={toggleClearSecret}
                  />
                </div>
              </AdvancedDisclosure>
            </div>
          </div>
        </div>
      ) : null}

      {/* CLOUDFLARE */}
      {tab === 'cloudflare' ? (
        <GlobalCloudflarePanel
          values={values}
          secretInputs={secretInputs}
          secrets={secrets}
          clearSecrets={clearSecrets}
          cloudflared={cloudflared}
          onValue={setVal}
          onSecret={setSecretInput}
          onToggleClear={toggleClearSecret}
          onCloudflaredChange={setCloudflared}
          onApplySnapshot={applySnapshot}
        />
      ) : null}

      {/* DOMAINS */}
      {tab === 'domains' ? (
        <GlobalDomainsPanel values={values} onValue={setVal} onApplySnapshot={applySnapshot} />
      ) : null}

      {/* STRIPE */}
      {tab === 'stripe' ? (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-12">
            <div className="bc-surface space-y-3.5 rounded-2xl p-5 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <CreditCard className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>Stripe Billing</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                      meta.stripeMode === 'live'
                        ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                        : meta.stripeMode === 'test'
                          ? 'bg-[var(--bg)] text-[var(--warning)]'
                          : 'bg-[var(--bg)] text-[var(--ink-subtle)]'
                    }`}
                  >
                    {meta.stripeMode}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={actionBusy === 'test-stripe'}
                    onClick={() =>
                      runAction('test-stripe', {
                        secretKey: secretInputs['stripe.secretKey'] || undefined
                      })
                    }
                    className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                  >
                    {actionBusy === 'test-stripe' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    Test
                  </button>
                  <button
                    type="button"
                    disabled={actionBusy === 'stripe-auto-setup' || !hasStripeKey}
                    onClick={() =>
                      runAction('stripe-auto-setup', {
                        secretKey: secretInputs['stripe.secretKey'] || undefined
                      })
                    }
                    className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
                  >
                    {actionBusy === 'stripe-auto-setup' ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Zap className="h-3 w-3" />
                    )}
                    Connect &amp; Setup
                  </button>
                </div>
              </div>

              <SecretField
                label="Secret Key"
                settingKey="stripe.secretKey"
                value={secretInputs['stripe.secretKey'] || ''}
                status={secrets['stripe.secretKey']}
                markedClear={clearSecrets.has('stripe.secretKey')}
                placeholder="sk_live_... or sk_test_..."
                onChange={(v) => setSecretInput('stripe.secretKey', v)}
                onToggleClear={toggleClearSecret}
              />

              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={`rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label ${
                    secrets['stripe.platformWebhookSecret']?.configured
                      ? 'text-[var(--success)]'
                      : 'text-[var(--ink-subtle)]'
                  }`}
                >
                  Billing Webhook:{' '}
                  {secrets['stripe.platformWebhookSecret']?.configured
                    ? 'auto-configured'
                    : stripeWebhookStatus === 'exists_on_stripe'
                      ? 'exists (secret missing)'
                      : 'auto on Connect'}
                </span>
                {stripeWebhookStatus === 'exists_on_stripe' ? (
                  <button
                    type="button"
                    disabled={actionBusy === 'stripe-auto-setup'}
                    onClick={() => runAction('stripe-auto-setup', { recreateWebhook: true })}
                    className="cursor-pointer text-[11px] font-medium text-[var(--accent-text)] underline"
                  >
                    Recreate
                  </button>
                ) : null}
                <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-subtle)]">
                  Prices: dynamic from table below
                </span>
              </div>

              <AdvancedDisclosure title="Advanced &amp; Stripe Connect">
                <SecretField
                  label="Platform Webhook Secret"
                  settingKey="stripe.platformWebhookSecret"
                  value={secretInputs['stripe.platformWebhookSecret'] || ''}
                  status={secrets['stripe.platformWebhookSecret']}
                  markedClear={clearSecrets.has('stripe.platformWebhookSecret')}
                  placeholder="whsec_... (auto-managed)"
                  onChange={(v) => setSecretInput('stripe.platformWebhookSecret', v)}
                  onToggleClear={toggleClearSecret}
                />

                <Field label="Connect Client ID" hint="optional, client stores">
                  <input
                    value={values['stripe.connectClientId'] || ''}
                    onChange={(e) => setVal('stripe.connectClientId', e.target.value)}
                    placeholder="ca_..."
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>

                <div className="space-y-2 border-t border-[var(--border)] pt-2">
                  <span className="text-[10px] font-medium text-[var(--ink-subtle)]">
                    Add-on Stripe Price IDs (monthly, recurring). Needed to bill add-ons on live subscriptions.
                  </span>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {['store', 'booking', 'events', 'blog', 'jobs'].map((id) => (
                      <Field key={id} label={`${id[0].toUpperCase()}${id.slice(1)} add-on`}>
                        <input
                          value={values[`stripe.addonPriceId.${id}`] || ''}
                          onChange={(e) => setVal(`stripe.addonPriceId.${id}` as any, e.target.value)}
                          placeholder="price_..."
                          className="bc-input !py-1.5 font-mono-label !text-xs"
                        />
                      </Field>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[var(--border)] pt-2">
                  {[
                    { label: 'Billing Webhook URL', url: webhooks.platformBilling },
                    { label: 'Connect Callback URL', url: webhooks.stripeConnect }
                  ].map((item) => (
                    <div key={item.label} className="space-y-1">
                      <span className="text-[10px] font-medium text-[var(--ink-subtle)]">{item.label}</span>
                      <div className="flex gap-1.5">
                        <input
                          readOnly
                          value={item.url}
                          className="bc-input flex-1 !py-1.5 font-mono-label !text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(item.url);
                            toast.success('Copied URL');
                          }}
                          className="bc-btn-outline shrink-0 !p-1.5"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </AdvancedDisclosure>
            </div>

            {/* Lifecycle */}
            <div className="bc-surface space-y-3 rounded-2xl p-5 lg:col-span-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--ink)]">Billing Lifecycle</span>
                <button
                  type="button"
                  disabled={actionBusy === 'sweep'}
                  onClick={runBillingSweep}
                  className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                >
                  {actionBusy === 'sweep' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Zap className="h-3 w-3" />}
                  Run Sweep
                </button>
              </div>
              <Field label="Grace Period (days)">
                <input
                  type="number"
                  min={1}
                  value={values['stripe.gracePeriodDays'] || '14'}
                  onChange={(e) => setVal('stripe.gracePeriodDays', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <ToggleRow
                label="Auto-suspend after grace period"
                checked={values['stripe.autoSuspendEnabled'] === 'true'}
                onChange={(v) => setVal('stripe.autoSuspendEnabled', v ? 'true' : 'false')}
              />
            </div>
          </div>

          {/* Live Pricing Editor */}
          <div className="bc-surface space-y-3 rounded-2xl p-5">
            <span className="text-xs font-semibold text-[var(--ink)]">Live Pricing (£ GBP)</span>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-[10px] text-[var(--ink-subtle)]">
                  <tr className="border-b border-[var(--border)]">
                    <th className="py-1.5 pr-3">Item</th>
                    <th className="py-1.5 pr-3">Build (£)</th>
                    <th className="py-1.5 pr-3">Monthly (£)</th>
                    <th className="py-1.5">Buyout (£)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  <tr>
                    <td className="py-2 pr-3 font-semibold text-[var(--ink)]">Base plan</td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={values['pricing.baseBuildGbp'] || '149'}
                        onChange={(e) => setVal('pricing.baseBuildGbp', e.target.value)}
                        className="bc-input w-24 !py-1 !text-xs"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={values['pricing.baseMonthlyGbp'] || '49'}
                        onChange={(e) => setVal('pricing.baseMonthlyGbp', e.target.value)}
                        className="bc-input w-24 !py-1 !text-xs"
                      />
                    </td>
                    <td className="py-2">
                      <input
                        type="number"
                        min={0}
                        value={values['pricing.baseBuyoutGbp'] || '395'}
                        onChange={(e) => setVal('pricing.baseBuyoutGbp', e.target.value)}
                        className="bc-input w-24 !py-1 !text-xs"
                      />
                    </td>
                  </tr>
                  {ADDON_MODULES.map((mod) => {
                    const o = addonOverrides[mod.id] || {};
                    return (
                      <tr key={mod.id}>
                        <td className="py-2 pr-3 text-[var(--ink-muted)]">{mod.shortName}</td>
                        <td className="py-2 pr-3">
                          <input
                            type="number"
                            min={0}
                            value={o.buildGbp ?? mod.buildGbp}
                            onChange={(e) => setAddonPrice(mod.id, 'buildGbp', e.target.value)}
                            className="bc-input w-24 !py-1 !text-xs"
                          />
                        </td>
                        <td className="py-2 pr-3">
                          <input
                            type="number"
                            min={0}
                            value={o.monthlyGbp ?? mod.monthlyGbp}
                            onChange={(e) => setAddonPrice(mod.id, 'monthlyGbp', e.target.value)}
                            className="bc-input w-24 !py-1 !text-xs"
                          />
                        </td>
                        <td className="py-2">
                          <input
                            type="number"
                            min={0}
                            value={o.buyoutGbp ?? mod.buyoutGbp}
                            onChange={(e) => setAddonPrice(mod.id, 'buyoutGbp', e.target.value)}
                            className="bc-input w-24 !py-1 !text-xs"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : null}

      {/* SERVICES (R2, Email, Push) */}
      {tab === 'services' ? (
        <div className="grid gap-4 lg:grid-cols-12">
          {/* R2 Storage */}
          <div className="bc-surface space-y-3 rounded-2xl p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                <HardDrive className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                <span>R2 Storage &amp; Retention</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={actionBusy === 'cloudflare-provision-r2-buckets'}
                  onClick={() =>
                    runAction('cloudflare-provision-r2-buckets', {
                      publicBucket: values['r2.publicBucket'] || undefined,
                      privateBucket: values['r2.privateBucket'] || undefined
                    })
                  }
                  className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                >
                  {actionBusy === 'cloudflare-provision-r2-buckets' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Cloud className="h-3 w-3" />
                  )}
                  Create Buckets
                </button>
                <button
                  type="button"
                  disabled={actionBusy === 'test-r2'}
                  onClick={() => runAction('test-r2')}
                  className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                >
                  {actionBusy === 'test-r2' ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                  Test
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 font-mono-label text-[var(--ink-muted)]">
                Account:{' '}
                {values['r2.accountId'] || values['cloudflare.accountId']
                  ? `synced from Cloudflare (${(values['r2.accountId'] || values['cloudflare.accountId']).slice(0, 8)}…)`
                  : 'connect Cloudflare first'}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SecretField
                label="Access Key ID"
                settingKey="r2.accessKeyId"
                value={secretInputs['r2.accessKeyId'] || ''}
                status={secrets['r2.accessKeyId']}
                markedClear={clearSecrets.has('r2.accessKeyId')}
                onChange={(v) => setSecretInput('r2.accessKeyId', v)}
                onToggleClear={toggleClearSecret}
              />
              <SecretField
                label="Secret Access Key"
                settingKey="r2.secretAccessKey"
                value={secretInputs['r2.secretAccessKey'] || ''}
                status={secrets['r2.secretAccessKey']}
                markedClear={clearSecrets.has('r2.secretAccessKey')}
                onChange={(v) => setSecretInput('r2.secretAccessKey', v)}
                onToggleClear={toggleClearSecret}
              />
              <Field label="Public Bucket">
                <input
                  value={values['r2.publicBucket'] || ''}
                  onChange={(e) => setVal('r2.publicBucket', e.target.value)}
                  placeholder="bytecrushed-public"
                  className="bc-input !py-1.5 font-mono-label !text-xs"
                />
              </Field>
              <Field label="Private Bucket">
                <input
                  value={values['r2.privateBucket'] || ''}
                  onChange={(e) => setVal('r2.privateBucket', e.target.value)}
                  placeholder="bytecrushed-private"
                  className="bc-input !py-1.5 font-mono-label !text-xs"
                />
              </Field>
            </div>
            <Field label="Public CDN URL">
              <input
                value={values['r2.publicBaseUrl'] || ''}
                onChange={(e) => setVal('r2.publicBaseUrl', e.target.value)}
                placeholder={primaryDomain ? `https://cdn.${primaryDomain}` : 'https://cdn.bytecrushed.com'}
                className="bc-input !py-1.5 font-mono-label !text-xs"
              />
            </Field>
            <div className="grid gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-2">
              <Field label="Max Snapshots / Site">
                <input
                  type="number"
                  min={1}
                  value={values['backups.maxSnapshotsPerSite'] || '30'}
                  onChange={(e) => setVal('backups.maxSnapshotsPerSite', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <Field label="Max Age (days)">
                <input
                  type="number"
                  min={1}
                  value={values['backups.maxAgeDays'] || '30'}
                  onChange={(e) => setVal('backups.maxAgeDays', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
            </div>
            <SecretField
              label="Restic Password (custom app backups)"
              settingKey="backups.resticPassword"
              value={secretInputs['backups.resticPassword'] || ''}
              status={secrets['backups.resticPassword']}
              markedClear={clearSecrets.has('backups.resticPassword')}
              onChange={(v) => setSecretInput('backups.resticPassword', v)}
              onToggleClear={toggleClearSecret}
            />
            <AdvancedDisclosure title="Advanced (Override R2 Account ID)">
              <Field label="R2 Account ID Override" hint="defaults to Cloudflare Account ID">
                <input
                  value={values['r2.accountId'] || ''}
                  onChange={(e) => setVal('r2.accountId', e.target.value)}
                  placeholder={values['cloudflare.accountId'] || 'Auto-synced'}
                  className="bc-input !py-1.5 font-mono-label !text-xs"
                />
              </Field>
            </AdvancedDisclosure>
          </div>

          <div className="space-y-4 lg:col-span-6">
            {/* Resend Email */}
            <div className="bc-surface space-y-3 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <Mail className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>Email (Resend)</span>
                </div>
                <button
                  type="button"
                  disabled={
                    actionBusy === 'email-auto-setup' ||
                    !(secrets['email.resendApiKey']?.configured || secretInputs['email.resendApiKey']?.trim())
                  }
                  onClick={() =>
                    runAction('email-auto-setup', {
                      resendApiKey: secretInputs['email.resendApiKey'] || undefined
                    })
                  }
                  className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
                >
                  {actionBusy === 'email-auto-setup' ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Zap className="h-3 w-3" />
                  )}
                  Connect &amp; Setup
                </button>
              </div>
              <SecretField
                label="Resend API Key"
                settingKey="email.resendApiKey"
                value={secretInputs['email.resendApiKey'] || ''}
                status={secrets['email.resendApiKey']}
                markedClear={clearSecrets.has('email.resendApiKey')}
                placeholder="re_..."
                onChange={(v) => setSecretInput('email.resendApiKey', v)}
                onToggleClear={toggleClearSecret}
              />
              <Field label="From Address" hint="auto-derived from domain">
                <input
                  value={values['email.fromAddress'] || ''}
                  onChange={(e) => setVal('email.fromAddress', e.target.value)}
                  className="bc-input !py-1.5 !text-xs"
                />
              </Field>
              <div className="flex gap-2 border-t border-[var(--border)] pt-3">
                <input
                  type="email"
                  value={testEmailTo}
                  onChange={(e) => setTestEmailTo(e.target.value)}
                  placeholder="test@bytecrushed.com"
                  className="bc-input flex-1 !py-1.5 !text-xs"
                />
                <button
                  type="button"
                  disabled={actionBusy === 'test-email'}
                  onClick={() => runAction('test-email', { to: testEmailTo })}
                  className="bc-btn-outline shrink-0 !px-3 !py-1.5 !text-xs"
                >
                  {actionBusy === 'test-email' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Send Test'}
                </button>
              </div>
            </div>

            {/* GitHub App (push-to-deploy) */}
            <div className="bc-surface space-y-3 rounded-2xl p-5">
              <div className="text-xs font-semibold text-[var(--ink)]">GitHub App (push-to-deploy)</div>
              <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
                Webhook URL: {(values['site.appUrl'] || '').replace(/\/$/, '')}/api/webhooks/github
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="App ID">
                  <input
                    value={values['github.appId'] || ''}
                    onChange={(e) => setVal('github.appId', e.target.value)}
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>
                <Field label="Installation ID">
                  <input
                    value={values['github.installationId'] || ''}
                    onChange={(e) => setVal('github.installationId', e.target.value)}
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>
                <SecretField
                  label="Private Key (PEM)"
                  settingKey="github.privateKey"
                  value={secretInputs['github.privateKey'] || ''}
                  status={secrets['github.privateKey']}
                  markedClear={clearSecrets.has('github.privateKey')}
                  onChange={(v) => setSecretInput('github.privateKey', v)}
                  onToggleClear={toggleClearSecret}
                />
                <SecretField
                  label="Webhook Secret"
                  settingKey="github.webhookSecret"
                  value={secretInputs['github.webhookSecret'] || ''}
                  status={secrets['github.webhookSecret']}
                  markedClear={clearSecrets.has('github.webhookSecret')}
                  onChange={(v) => setSecretInput('github.webhookSecret', v)}
                  onToggleClear={toggleClearSecret}
                />
              </div>
            </div>

            {/* Web Push VAPID */}
            <div className="bc-surface space-y-3 rounded-2xl p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                  <Bell className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  <span>Web Push (VAPID)</span>
                  <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                    Auto-managed · {meta.vapidConfigured !== false ? 'Active' : 'Ready'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={actionBusy === 'generate-vapid'}
                  onClick={() => runAction('generate-vapid')}
                  className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                >
                  {actionBusy === 'generate-vapid' ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Rotate Keys'}
                </button>
              </div>
              <p className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
                Subject: {derivedSubject}
              </p>
              <AdvancedDisclosure title="Advanced (Manual VAPID Keys)">
                <Field label="Public Key">
                  <input
                    value={values['push.vapidPublicKey'] || ''}
                    onChange={(e) => setVal('push.vapidPublicKey', e.target.value)}
                    className="bc-input !py-1.5 font-mono-label !text-[11px]"
                  />
                </Field>
                <SecretField
                  label="Private Key"
                  settingKey="push.vapidPrivateKey"
                  value={secretInputs['push.vapidPrivateKey'] || ''}
                  status={secrets['push.vapidPrivateKey']}
                  markedClear={clearSecrets.has('push.vapidPrivateKey')}
                  onChange={(v) => setSecretInput('push.vapidPrivateKey', v)}
                  onToggleClear={toggleClearSecret}
                />
                <Field label="Subject">
                  <input
                    value={values['push.vapidSubject'] || ''}
                    onChange={(e) => setVal('push.vapidSubject', e.target.value)}
                    placeholder="mailto:support@bytecrushed.com"
                    className="bc-input !py-1.5 font-mono-label !text-xs"
                  />
                </Field>
              </AdvancedDisclosure>
            </div>
          </div>
        </div>
      ) : null}

      {/* SYSTEM */}
      {tab === 'system' ? (
        <GlobalSystemPanel
          values={values}
          meta={meta}
          onValue={setVal}
          onFleetRefresh={onFleetRefresh}
        />
      ) : null}
    </div>
  );
}
