'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Database,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  Link2,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Wand2
} from 'lucide-react';
import { toast } from 'sonner';

interface SiteItem {
  id: string;
  slug: string;
  name: string;
  industry: string;
  status: string;
  planTier: string;
  isTemplate?: boolean;
  port?: number | null;
}

interface EnquiryItem {
  id: string;
  name: string;
  email: string;
  businessName: string;
  packageInterest: string;
  budget: string;
  message: string;
  status: string;
  createdAt: string;
}

interface ProjectOrderItem {
  id: string;
  userId: string | null;
  siteId: string | null;
  siteSlug: string | null;
  siteStatus?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  businessName: string;
  industry: string;
  presetId: string;
  brandColor: string;
  domainPreference: string;
  businessSummary: string;
  selectedModules: string[];
  customRequest: string;
  planTier: string;
  buildPriceGbp: number;
  monthlyPriceGbp: number;
  dueTodayGbp: number;
  paymentStatus: string;
  paymentMode: string;
  claimUrl: string | null;
  notes: string;
  createdAt: string;
}

interface SecretKeyRow {
  id: string;
  keyName: string;
  updatedAt: string;
}

export function AdminWorkspace({
  initialSites,
  initialEnquiries,
  initialOrders = []
}: {
  initialSites: SiteItem[];
  initialEnquiries: EnquiryItem[];
  initialOrders?: ProjectOrderItem[];
}) {
  const [sites, setSites] = useState<SiteItem[]>(initialSites);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>(initialEnquiries);
  const [orders, setOrders] = useState<ProjectOrderItem[]>(initialOrders);
  const [selectedSiteId, setSelectedSiteId] = useState<string>(initialSites[0]?.id || '');
  const [secretKeys, setSecretKeys] = useState<SecretKeyRow[]>([]);
  const [provisioningOrderId, setProvisioningOrderId] = useState<string | null>(null);

  // New site form
  const [siteName, setSiteName] = useState('');
  const [siteIndustry, setSiteIndustry] = useState('trade');
  const [sitePreset, setSitePreset] = useState('');
  const [sitePlan, setSitePlan] = useState<'starter' | 'essential' | 'professional' | 'commerce' | 'growth'>('essential');

  // Claim link form
  const [claimEmail, setClaimEmail] = useState('');
  const [claimRole, setClaimRole] = useState<'owner' | 'staff'>('owner');
  const [latestClaimUrl, setLatestClaimUrl] = useState('');

  // Vault form
  const [secretName, setSecretName] = useState('STRIPE_CONNECT_ACCOUNT_ID');
  const [secretVal, setSecretVal] = useState('');
  const [busy, setBusy] = useState(false);

  async function refreshSecrets(siteId: string) {
    if (!siteId) return setSecretKeys([]);
    const res = await fetch(`/api/admin/secrets?siteId=${encodeURIComponent(siteId)}`);
    const out = await res.json();
    if (res.ok) setSecretKeys(out.keys || []);
  }

  async function handleProvisionFromOrder(
    order: ProjectOrderItem,
    shareWithCustomer: boolean
  ) {
    setProvisioningOrderId(order.id);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/provision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shareWithCustomer })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not update site from specification');

      setSites((prev) => {
        const exists = prev.some((s) => s.id === out.site.id);
        if (exists) {
          return prev.map((s) => (s.id === out.site.id ? { ...s, status: out.site.status } : s));
        }
        return [out.site, ...prev];
      });
      setSelectedSiteId(out.site.id);
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                siteId: out.site.id,
                siteSlug: out.site.slug,
                siteStatus: out.site.status,
                claimUrl: out.claimUrl || o.claimUrl
              }
            : o
        )
      );
      if (out.claimUrl) {
        setLatestClaimUrl(out.claimUrl);
      }

      if (!shareWithCustomer) {
        toast.success(`Created hidden internal draft "${out.site.name}" — ready in Builder`);
      } else {
        toast.success(
          out.linkedOwner
            ? `Sent "${out.site.name}" to ${order.customerEmail} (now visible in bytecrushed workspace)`
            : `Promoted "${out.site.name}" to staging & generated 1-click claim link for ${order.customerEmail}`
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Provisioning failed');
    } finally {
      setProvisioningOrderId(null);
    }
  }

  async function handleUpdateOrderStatus(orderId: string, paymentStatus: string) {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentStatus })
    });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, paymentStatus } : o)));
      toast.success(`Order marked ${paymentStatus}`);
    }
  }

  async function handleCreateSite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch('/api/admin/sites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: siteName,
          industry: siteIndustry,
          presetId: sitePreset || undefined,
          planTier: sitePlan === 'professional' ? 'essential' : sitePlan
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not create site');
      setSites((prev) => [out.site, ...prev]);
      setSelectedSiteId(out.site.id);
      setSiteName('');
      toast.success(`Provisioned "${out.site.name}" from UK ${siteIndustry} recipe`);
      await refreshSecrets(out.site.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleCloneSite(site: SiteItem, isTemplate: boolean) {
    const targetName = window.prompt(
      isTemplate ? 'Name for this Agency Template:' : 'Name for duplicated site:',
      isTemplate ? `${site.name} Template` : `${site.name} Copy`
    );
    if (!targetName?.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetName: targetName.trim(), isTemplate })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Clone failed');
      setSites((prev) => [out.site, ...prev]);
      toast.success(
        isTemplate
          ? `Saved sanitized Agency Template "${out.site.name}"`
          : `Duplicated "${out.site.name}" (all private client data wiped)`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleIssueClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSiteId) return toast.error('Select a site first');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: selectedSiteId,
          invitedEmail: claimEmail,
          role: claimRole
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not generate claim link');
      setLatestClaimUrl(out.claimUrl);
      setClaimEmail('');
      toast.success('1-click Claim & Activate link generated');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveSecret(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSiteId) return toast.error('Select a site first');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteId: selectedSiteId, keyName: secretName, value: secretVal })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not encrypt secret');
      setSecretVal('');
      toast.success(`Encrypted and stored ${secretName}`);
      await refreshSecrets(selectedSiteId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSecret(keyName: string) {
    if (!selectedSiteId) return;
    const res = await fetch(
      `/api/admin/secrets?siteId=${encodeURIComponent(selectedSiteId)}&keyName=${encodeURIComponent(keyName)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      toast.success(`Deleted ${keyName}`);
      await refreshSecrets(selectedSiteId);
    }
  }

  async function updateEnquiryStatus(id: string, status: string) {
    const res = await fetch('/api/admin/enquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    if (res.ok) {
      setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
      toast.success(`Enquiry marked ${status}`);
    }
  }

  return (
    <div className="space-y-8">
      {/* Customer Specifications & Orders — Admin-Controlled Drafts & Delivery */}
      <section className="bc-surface rounded-2xl p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <Sparkles className="h-4 w-4" />
              <span>Customer Orders &amp; Specifications ({orders.length})</span>
            </div>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Paid orders quietly create a hidden internal draft for you to polish in the Builder.
              Customers never see a draft until you explicitly click Send to Customer.
            </p>
          </div>
          <Link href="/start" className="bc-btn-outline !px-3.5 !py-2 !text-xs">
            Preview Order Flow
          </Link>
        </div>

        {orders.length === 0 ? (
          <p className="mt-5 rounded-xl bg-[var(--bg)] p-5 text-xs text-[var(--ink-muted)]">
            No website orders submitted yet. Orders from <code>/start</code> and{' '}
            <code>/portal/new</code> appear here with 1-click site provisioning.
          </p>
        ) : (
          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {orders.map((ord) => {
              const isHiddenDraft = Boolean(ord.siteSlug) && (!ord.siteStatus || ord.siteStatus === 'draft');
              const isShared = Boolean(ord.siteSlug) && Boolean(ord.siteStatus) && ord.siteStatus !== 'draft';

              return (
                <div key={ord.id} className="rounded-2xl bg-[var(--bg)] p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-[var(--ink)]">
                          {ord.businessName}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            ord.paymentStatus === 'paid'
                              ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                              : ord.paymentStatus === 'pending_quote'
                                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                                : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {ord.customerName} · {ord.customerEmail}
                        {ord.customerPhone ? ` · ${ord.customerPhone}` : ''}
                      </p>
                    </div>

                    <select
                      value={ord.paymentStatus}
                      onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                      className="rounded-lg bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)]"
                    >
                      {['paid', 'reserved', 'pending_quote', 'cancelled'].map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 font-medium text-[var(--ink)]">
                      £{ord.buildPriceGbp} build + £{ord.monthlyPriceGbp}/mo (£{ord.dueTodayGbp} today)
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[var(--ink-muted)]">
                      {ord.industry} · {ord.presetId}
                    </span>
                    {ord.selectedModules.map((mod) => (
                      <span
                        key={mod}
                        className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-semibold text-[var(--accent-text)]"
                      >
                        +{mod}
                      </span>
                    ))}
                  </div>

                  {ord.businessSummary ? (
                    <p className="mt-3 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {ord.businessSummary}
                    </p>
                  ) : null}

                  {ord.customRequest ? (
                    <div className="mt-3 rounded-xl bg-[var(--accent-soft)] p-3 text-xs">
                      <span className="font-semibold text-[var(--accent-text)]">
                        Custom Request:
                      </span>{' '}
                      <span className="text-[var(--ink)]">{ord.customRequest}</span>
                    </div>
                  ) : null}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pt-2">
                    {isShared && ord.siteSlug ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--success)]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Sent to customer ({ord.siteStatus})
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {ord.claimUrl ? (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(ord.claimUrl || '');
                                toast.success('Copied 1-click client claim link');
                              }}
                              className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Claim Link
                            </button>
                          ) : null}
                          <Link
                            href={`/admin/builder/${ord.siteSlug}`}
                            className="bc-btn-primary !px-3.5 !py-1.5 !text-xs"
                          >
                            <Layers className="h-3.5 w-3.5" />
                            Open in Builder
                          </Link>
                        </div>
                      </>
                    ) : isHiddenDraft && ord.siteSlug ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
                          <EyeOff className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                          Internal draft (hidden from customer)
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/admin/builder/${ord.siteSlug}`}
                            className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                          >
                            <Layers className="h-3.5 w-3.5" />
                            Polish in Builder
                          </Link>
                          <button
                            type="button"
                            disabled={provisioningOrderId === ord.id}
                            onClick={() => handleProvisionFromOrder(ord, true)}
                            className="bc-btn-primary !px-3.5 !py-1.5 !text-xs"
                          >
                            <Send className="h-3.5 w-3.5" />
                            {provisioningOrderId === ord.id ? 'Sending...' : 'Send to Customer'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <span className="text-xs text-[var(--ink-subtle)]">
                          No draft created yet
                        </span>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={provisioningOrderId === ord.id}
                            onClick={() => handleProvisionFromOrder(ord, false)}
                            className="bc-btn-outline !px-3.5 !py-1.5 !text-xs"
                          >
                            <Wand2 className="h-3.5 w-3.5" />
                            {provisioningOrderId === ord.id ? 'Creating...' : 'Create Internal Draft'}
                          </button>
                          <button
                            type="button"
                            disabled={provisioningOrderId === ord.id}
                            onClick={() => handleProvisionFromOrder(ord, true)}
                            className="bc-btn-primary !px-3.5 !py-1.5 !text-xs"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Create &amp; Send
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Left: Sites & Creation */}
        <section className="space-y-6 lg:col-span-7">
          <div className="bc-surface rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Spin Up Client Site Manually from UK Recipe
            </h2>
            <form onSubmit={handleCreateSite} className="mt-4 grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="Client business name"
                className="bc-input sm:col-span-2"
              />
              <select
                value={sitePlan}
                onChange={(e) =>
                  setSitePlan(
                    e.target.value as 'starter' | 'essential' | 'professional' | 'commerce' | 'growth'
                  )
                }
                className="bc-input"
              >
                <option value="essential">Essential (£49/mo)</option>
                <option value="professional">Professional (£59+/mo)</option>
                <option value="commerce">Shop (£74/mo)</option>
                <option value="growth">Growth (£129/mo)</option>
              </select>
              <select
                value={siteIndustry}
                onChange={(e) => setSiteIndustry(e.target.value)}
                className="bc-input"
              >
                <option value="trade">UK Trade &amp; Craft</option>
                <option value="shop">UK Online Shop</option>
                <option value="salon">UK Salon &amp; Booking</option>
                <option value="cafe">UK Cafe &amp; Bakery</option>
                <option value="agency">Creative Agency</option>
              </select>
              <select
                value={sitePreset}
                onChange={(e) => setSitePreset(e.target.value)}
                className="bc-input"
              >
                <option value="">Recipe Default Style</option>
                <option value="swiss-minimal">Swiss Minimal</option>
                <option value="luxury-editorial">Luxury Editorial</option>
                <option value="warm-organic">Warm Organic</option>
                <option value="modern-saas">Modern SaaS</option>
                <option value="bold-brutalist">Bold Brutalist</option>
                <option value="dark-studio">Dark Studio</option>
                <option value="boutique-retail">Boutique Retail</option>
              </select>
              <button type="submit" disabled={busy} className="bc-btn-primary">
                <Plus className="h-4 w-4" />
                New Site
              </button>
            </form>
          </div>

          <div className="bc-surface rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Managed Sites &amp; Templates ({sites.length})
            </h2>
            {sites.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--ink-muted)]">No sites created yet.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {sites.map((site) => (
                  <div
                    key={site.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-3.5 transition-colors ${
                      selectedSiteId === site.id ? 'bg-[var(--accent-soft)]' : 'bg-[var(--bg)]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSiteId(site.id);
                        refreshSecrets(site.id);
                      }}
                      className="min-w-0 flex-1 cursor-pointer text-left"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            selectedSiteId === site.id
                              ? 'bg-[var(--accent)]'
                              : 'bg-[var(--ink-subtle)]/40'
                          }`}
                        />
                        <span className="truncate text-sm font-semibold text-[var(--ink)]">
                          {site.name}
                        </span>
                        {site.isTemplate ? (
                          <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                            Template
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 pl-4 text-[11px] text-[var(--ink-subtle)]">
                        /{site.slug} · {site.industry} · {site.planTier} · {site.status}
                      </p>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <Link
                        href={`/admin/builder/${site.slug}`}
                        className="bc-btn-accent !px-3 !py-1.5 !text-xs"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        Builder
                      </Link>
                      <Link
                        href={`/admin/domains/${site.slug}`}
                        className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                        title="Cloudflare Domain, R2 Backups & Client Staging"
                      >
                        <Globe className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/admin/database/${site.slug}`}
                        className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                        title="SQLite Table Inspector & Backups"
                      >
                        <Database className="h-3.5 w-3.5" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleCloneSite(site, false)}
                        className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                        title="Duplicate site (sanitizes private client data)"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCloneSite(site, true)}
                        className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                        title="Save as Agency Template"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Enquiries Inbox */}
          <div className="bc-surface rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Incoming Enquiries ({enquiries.length})
            </h2>
            {enquiries.length === 0 ? (
              <p className="mt-3 text-xs text-[var(--ink-muted)]">No enquiries submitted yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {enquiries.map((enq) => (
                  <div key={enq.id} className="rounded-xl bg-[var(--bg)] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[var(--ink)]">
                          {enq.businessName || enq.name}{' '}
                          <span className="text-xs font-medium text-[var(--accent-text)]">
                            ({enq.packageInterest})
                          </span>
                        </p>
                        <p className="text-xs text-[var(--ink-muted)]">
                          {enq.name} · {enq.email} {enq.budget ? `· ${enq.budget}` : ''}
                        </p>
                      </div>
                      <select
                        value={enq.status}
                        onChange={(e) => updateEnquiryStatus(enq.id, e.target.value)}
                        className="rounded-lg bg-[var(--surface)] px-2.5 py-1 text-xs text-[var(--ink)]"
                      >
                        {['new', 'contacted', 'quoted', 'won', 'archived'].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                    <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-muted)]">
                      {enq.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right: Claim Links + AES-256 Vault for Selected Site */}
        <aside className="space-y-6 lg:col-span-5">
          <div className="bc-surface rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <Link2 className="h-4 w-4" />
              <span>1-Click Claim Link</span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
              Invite a client to claim the selected site and connect it to their bytecrushed
              account.
            </p>

            <form onSubmit={handleIssueClaim} className="mt-4 space-y-3">
              <input
                type="email"
                required
                value={claimEmail}
                onChange={(e) => setClaimEmail(e.target.value)}
                placeholder="client@business.co.uk"
                className="bc-input"
              />
              <select
                value={claimRole}
                onChange={(e) => setClaimRole(e.target.value as 'owner' | 'staff')}
                className="bc-input"
              >
                <option value="owner">Owner (Full Workspace + Billing)</option>
                <option value="staff">Staff (Assigned Modules)</option>
              </select>
              <button type="submit" disabled={busy || !selectedSiteId} className="bc-btn-accent w-full">
                Generate Claim &amp; Activate Link
              </button>
            </form>

            {latestClaimUrl ? (
              <div className="mt-4 rounded-xl bg-[var(--bg)] p-3.5">
                <p className="text-[11px] text-[var(--ink-muted)]">Single-use Claim Link:</p>
                <div className="mt-1.5 flex items-center gap-2">
                  <code className="flex-1 truncate text-xs text-[var(--accent-text)]">
                    {latestClaimUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(latestClaimUrl);
                      toast.success('Copied claim link');
                    }}
                    className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>

          <div className="bc-surface rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
              <KeyRound className="h-4 w-4" />
              <span>AES-256-GCM Secret Vault</span>
            </div>
            <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
              Per-site credentials are encrypted at rest with AAD site binding. Plaintext values are
              never returned after saving.
            </p>

            <form onSubmit={handleSaveSecret} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={secretName}
                onChange={(e) => setSecretName(e.target.value.toUpperCase())}
                placeholder="STRIPE_CONNECT_ACCOUNT_ID"
                className="bc-input font-mono text-xs"
              />
              <input
                type="password"
                required
                value={secretVal}
                onChange={(e) => setSecretVal(e.target.value)}
                placeholder="Secret value (encrypted immediately)"
                className="bc-input"
              />
              <button type="submit" disabled={busy || !selectedSiteId} className="bc-btn-primary w-full">
                Encrypt &amp; Store Secret
              </button>
            </form>

            {secretKeys.length > 0 ? (
              <ul className="mt-4 space-y-2 pt-3">
                {secretKeys.map((row) => (
                  <li
                    key={row.id}
                    className="flex items-center justify-between rounded-xl bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                  >
                    <span className="font-mono text-[var(--ink)]">{row.keyName}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteSecret(row.keyName)}
                      className="cursor-pointer text-[var(--ink-subtle)] hover:text-[var(--danger)]"
                      aria-label={`Delete ${row.keyName}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
