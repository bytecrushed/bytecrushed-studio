'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookmarkPlus,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  EyeOff,
  Globe,
  Hammer,
  Inbox,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  RotateCw,
  Search,
  Send,
  Server,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Wand2
} from 'lucide-react';
import { toast } from 'sonner';
import { BC_EASE, BC_SPRING } from '@/components/motion/MotionPrimitives';
import { SectionBuilder } from '@/components/SectionBuilder';
import { AdminDomainControlPlane } from '@/components/AdminDomainControlPlane';
import { AdminDatabaseInspector } from '@/components/AdminDatabaseInspector';
import { AdminBlockLibrary } from '@/components/AdminBlockLibrary';

export interface SiteRuntime {
  slug: string;
  state: 'running' | 'starting' | 'sleeping' | 'stopped' | 'errored';
  port: number | null;
  pid: number | null;
  url: string | null;
  alwaysOn: boolean;
  startedAt: number | null;
  lastActivityAt: number | null;
  idleTimeoutMs: number;
}

export interface SiteItem {
  id: string;
  slug: string;
  name: string;
  industry: string;
  status: string;
  planTier: string;
  isTemplate?: boolean;
  port?: number | null;
  runtime?: SiteRuntime | null;
  hasBuild?: boolean;
  hasProject?: boolean;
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

type AdminTab = 'fleet' | 'builder' | 'domains' | 'database' | 'settings' | 'orders' | 'blocks';

function formatUptime(startedAt: number | null | undefined): string {
  if (!startedAt) return '—';
  const diffSec = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
  if (diffSec < 60) return `${diffSec}s`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m`;
  return `${Math.floor(hrs / 24)}d ${hrs % 24}h`;
}

function InlineBuilderTab({
  site,
  onRuntimeChange
}: {
  site: SiteItem;
  onRuntimeChange: (slug: string, runtime: SiteRuntime | null, hasBuild?: boolean) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payload, setPayload] = useState<{ site: any; state: any; runtime: any } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/builder`)
      .then(async (res) => {
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || 'Could not load builder');
        if (!cancelled) {
          setPayload(out);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load builder');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [site.slug]);

  if (loading) {
    return (
      <div className="bc-surface flex min-h-[480px] flex-col items-center justify-center gap-3 rounded-2xl p-10 text-sm text-[var(--ink-muted)]">
        <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-text)]" />
        <span>Loading Studio Builder for {site.name}...</span>
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="bc-surface rounded-2xl p-8 text-center text-sm text-[var(--danger)]">
        {error || 'Builder payload unavailable.'}
      </div>
    );
  }

  return (
    <SectionBuilder
      key={site.slug}
      embedded
      site={{
        id: payload.site.id,
        slug: payload.site.slug,
        name: payload.site.name,
        industry: payload.site.industry,
        status: payload.site.status,
        planTier: payload.site.planTier,
        isTemplate: Boolean(payload.site.isTemplate)
      }}
      initialState={payload.state}
      initialRuntime={payload.runtime}
      onRuntimeChange={(rt) => onRuntimeChange(site.slug, rt, true)}
    />
  );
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
  const [activeTab, setActiveTab] = useState<AdminTab>('fleet');
  const [sites, setSites] = useState<SiteItem[]>(initialSites);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>(initialEnquiries);
  const [orders, setOrders] = useState<ProjectOrderItem[]>(initialOrders);
  const [selectedSiteId, setSelectedSiteId] = useState<string>(initialSites[0]?.id || '');

  // Fleet filters & runtime busy map
  const [fleetFilter, setFleetFilter] = useState<'all' | 'running' | 'stopped' | 'needs_build'>('all');
  const [fleetSearch, setFleetSearch] = useState('');
  const [runtimeBusy, setRuntimeBusy] = useState<Record<string, string>>({});
  const [refreshingFleet, setRefreshingFleet] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create site form
  const [siteName, setSiteName] = useState('');
  const [siteIndustry, setSiteIndustry] = useState('trade');
  const [sitePreset, setSitePreset] = useState('');
  const [sitePlan, setSitePlan] = useState<'starter' | 'essential' | 'professional' | 'commerce' | 'growth'>('essential');

  // Inline site settings state (synced to selectedSite)
  const selectedSite = useMemo(
    () => sites.find((s) => s.id === selectedSiteId) || sites[0] || null,
    [sites, selectedSiteId]
  );

  const [editName, setEditName] = useState(selectedSite?.name || '');
  const [editStatus, setEditStatus] = useState(selectedSite?.status || 'draft');
  const [editPlanTier, setEditPlanTier] = useState(selectedSite?.planTier || 'essential');
  const [editIsTemplate, setEditIsTemplate] = useState(Boolean(selectedSite?.isTemplate));

  // Secrets & claims
  const [secretKeys, setSecretKeys] = useState<SecretKeyRow[]>([]);
  const [claimEmail, setClaimEmail] = useState('');
  const [claimRole, setClaimRole] = useState<'owner' | 'staff'>('owner');
  const [latestClaimUrl, setLatestClaimUrl] = useState('');
  const [secretName, setSecretName] = useState('STRIPE_CONNECT_ACCOUNT_ID');
  const [secretVal, setSecretVal] = useState('');

  // Misc action busy states
  const [busy, setBusy] = useState(false);
  const [provisioningOrderId, setProvisioningOrderId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSite) return;
    setEditName(selectedSite.name);
    setEditStatus(selectedSite.status);
    setEditPlanTier(selectedSite.planTier);
    setEditIsTemplate(Boolean(selectedSite.isTemplate));
  }, [selectedSite?.id, selectedSite?.name, selectedSite?.status, selectedSite?.planTier, selectedSite?.isTemplate]);

  const refreshSecrets = useCallback(async (siteId: string) => {
    if (!siteId) return setSecretKeys([]);
    const res = await fetch(`/api/admin/secrets?siteId=${encodeURIComponent(siteId)}`);
    const out = await res.json();
    if (res.ok) setSecretKeys(out.keys || []);
  }, []);

  useEffect(() => {
    if (activeTab === 'settings' && selectedSite?.id) {
      refreshSecrets(selectedSite.id);
    }
  }, [activeTab, selectedSite?.id, refreshSecrets]);

  const refreshFleet = useCallback(async (silent = false) => {
    if (!silent) setRefreshingFleet(true);
    try {
      const res = await fetch('/api/admin/sites');
      const out = await res.json();
      if (res.ok && Array.isArray(out.sites)) {
        setSites(out.sites);
      }
    } catch {
      // ignore transient poll failure
    } finally {
      if (!silent) setRefreshingFleet(false);
    }
  }, []);

  // Poll live fleet runtime every 15s while on Fleet tab
  useEffect(() => {
    if (activeTab !== 'fleet') return;
    const timer = setInterval(() => {
      refreshFleet(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [activeTab, refreshFleet]);

  function updateSiteRuntimeLocal(slug: string, runtime: SiteRuntime | null, hasBuild?: boolean) {
    setSites((prev) =>
      prev.map((s) =>
        s.slug === slug
          ? {
              ...s,
              port: runtime?.port ?? s.port,
              runtime,
              hasBuild: hasBuild ?? s.hasBuild
            }
          : s
      )
    );
  }

  async function handleRuntimeAction(
    site: SiteItem,
    action: 'start' | 'stop' | 'restart' | 'build' | 'build-and-launch'
  ) {
    setRuntimeBusy((prev) => ({ ...prev, [site.slug]: action }));
    try {
      if (action === 'build' || action === 'build-and-launch') {
        toast.info(
          action === 'build'
            ? `Building ${site.name} in background...`
            : `Building & launching ${site.name}...`
        );
      }
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(site.slug)}/runtime`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || `Failed to ${action}`);

      updateSiteRuntimeLocal(
        site.slug,
        out.runtime ?? null,
        out.hasBuild || action === 'build' || action === 'build-and-launch' ? true : site.hasBuild
      );

      if (action === 'stop') {
        toast.success(`Stopped ${site.name}`);
      } else if (action === 'build') {
        toast.success(
          `Built ${site.name}${out.buildDurationMs ? ` in ${(out.buildDurationMs / 1000).toFixed(1)}s` : ''}`
        );
      } else if (action === 'build-and-launch') {
        toast.success(
          `${site.name} live on :${out.runtime?.port}${out.buildDurationMs ? ` (${(out.buildDurationMs / 1000).toFixed(1)}s build)` : ''}`
        );
      } else {
        toast.success(`${site.name} running on :${out.runtime?.port}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `Runtime ${action} failed`);
    } finally {
      setRuntimeBusy((prev) => {
        const next = { ...prev };
        delete next[site.slug];
        return next;
      });
    }
  }

  function jumpToSiteTab(siteIdOrSlug: string, tab: AdminTab) {
    const match = sites.find((s) => s.id === siteIdOrSlug || s.slug === siteIdOrSlug);
    if (match) setSelectedSiteId(match.id);
    setActiveTab(tab);
  }

  async function handleSaveSiteSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSite) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sites/${encodeURIComponent(selectedSite.slug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          status: editStatus,
          planTier: editPlanTier,
          isTemplate: editIsTemplate
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not update settings');
      if (out.site) {
        setSites((prev) => prev.map((s) => (s.id === selectedSite.id ? out.site : s)));
      }
      toast.success(`Saved settings for ${editName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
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
          planTier: sitePlan
        })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not create site');
      setSites((prev) => [out.site, ...prev]);
      setSelectedSiteId(out.site.id);
      setSiteName('');
      setShowCreateForm(false);
      toast.success(`Provisioned "${out.site.name}" from UK ${siteIndustry} recipe`);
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
      setSelectedSiteId(out.site.id);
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
    if (!selectedSite) return toast.error('Select a site first');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteId: selectedSite.id,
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
    if (!selectedSite) return toast.error('Select a site first');
    setBusy(true);
    try {
      const res = await fetch('/api/admin/secrets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siteId: selectedSite.id, keyName: secretName, value: secretVal })
      });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Could not encrypt secret');
      setSecretVal('');
      toast.success(`Encrypted and stored ${secretName}`);
      await refreshSecrets(selectedSite.id);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSecret(keyName: string) {
    if (!selectedSite) return;
    const res = await fetch(
      `/api/admin/secrets?siteId=${encodeURIComponent(selectedSite.id)}&keyName=${encodeURIComponent(keyName)}`,
      { method: 'DELETE' }
    );
    if (res.ok) {
      toast.success(`Deleted ${keyName}`);
      await refreshSecrets(selectedSite.id);
    }
  }

  async function handleProvisionFromOrder(order: ProjectOrderItem, shareWithCustomer: boolean) {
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
      if (out.claimUrl) setLatestClaimUrl(out.claimUrl);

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

  async function runBillingLifecycleSweep() {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/billing/lifecycle', { method: 'POST' });
      const out = await res.json();
      if (!res.ok) throw new Error(out.error || 'Lifecycle check failed');
      toast.success(
        `Lifecycle sweep done: ${out.suspendedPastDue || 0} suspended, ${out.suspendedBuyout || 0} buyout grace ended`
      );
      await refreshFleet(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lifecycle check failed');
    } finally {
      setBusy(false);
    }
  }

  // Computed fleet stats
  const runningSites = useMemo(
    () => sites.filter((s) => s.runtime?.state === 'running'),
    [sites]
  );
  const builtSitesCount = useMemo(() => sites.filter((s) => s.hasBuild).length, [sites]);
  const openOrdersCount = useMemo(
    () => orders.filter((o) => o.paymentStatus !== 'cancelled' && (!o.siteStatus || o.siteStatus === 'draft')).length,
    [orders]
  );

  const filteredFleet = useMemo(() => {
    const q = fleetSearch.trim().toLowerCase();
    return sites.filter((s) => {
      const isRunning = s.runtime?.state === 'running';
      if (fleetFilter === 'running' && !isRunning) return false;
      if (fleetFilter === 'stopped' && isRunning) return false;
      if (fleetFilter === 'needs_build' && s.hasBuild) return false;
      if (q) {
        const hay = `${s.name} ${s.slug} ${s.industry} ${s.status} ${s.planTier} ${s.runtime?.port || s.port || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sites, fleetFilter, fleetSearch]);

  const TABS: Array<{ id: AdminTab; label: string; icon: any; badge?: number }> = [
    { id: 'fleet', label: 'Hosting & Fleet', icon: Server, badge: runningSites.length || undefined },
    { id: 'builder', label: 'Builder', icon: Wand2 },
    { id: 'domains', label: 'Domains & SSL', icon: Globe },
    { id: 'database', label: 'Database', icon: Database },
    { id: 'settings', label: 'Site Settings', icon: Settings },
    {
      id: 'orders',
      label: 'Orders & Leads',
      icon: Inbox,
      badge: openOrdersCount + enquiries.filter((e) => e.status === 'new').length || undefined
    },
    { id: 'blocks', label: 'Block Library', icon: Layers }
  ];

  const selectedRunning = selectedSite?.runtime?.state === 'running';
  const selectedBusyAction = selectedSite ? runtimeBusy[selectedSite.slug] : undefined;

  return (
    <div className="space-y-6">
      {/* Live Hosting Fleet KPI Bar */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bc-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Running Now</span>
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                runningSites.length > 0 ? 'animate-pulse bg-[var(--success)]' : 'bg-[var(--ink-subtle)]/40'
              }`}
            />
          </div>
          <p className="font-display mt-2 text-3xl text-[var(--ink)] tabular-nums">
            {runningSites.length}{' '}
            <span className="text-base font-normal text-[var(--ink-subtle)]">/ {sites.length}</span>
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">Active hosted site processes</p>
        </div>

        <div className="bc-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Active Ports</span>
            <Activity className="h-4 w-4 text-[var(--accent-text)]" />
          </div>
          <p className="font-mono-label mt-2 truncate text-lg text-[var(--ink)]">
            {runningSites.length > 0
              ? runningSites.map((s) => `:${s.runtime?.port}`).join(', ')
              : 'Idle'}
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
            Localhost 127.0.0.1 allocated ports
          </p>
        </div>

        <div className="bc-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Production Builds</span>
            <Hammer className="h-4 w-4 text-[var(--accent-text)]" />
          </div>
          <p className="font-display mt-2 text-3xl text-[var(--ink)] tabular-nums">
            {builtSitesCount}{' '}
            <span className="text-base font-normal text-[var(--ink-subtle)]">/ {sites.length}</span>
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">Ready for instant wake</p>
        </div>

        <div className="bc-surface rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[var(--ink-muted)]">Orders &amp; Leads</span>
            <Sparkles className="h-4 w-4 text-[var(--accent-text)]" />
          </div>
          <p className="font-display mt-2 text-3xl text-[var(--ink)] tabular-nums">
            {orders.length}{' '}
            <span className="text-base font-normal text-[var(--ink-subtle)]">
              · {enquiries.length} leads
            </span>
          </p>
          <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
            {openOrdersCount > 0 ? `${openOrdersCount} draft orders awaiting delivery` : 'All orders up to date'}
          </p>
        </div>
      </div>

      {/* Persistent Active Site Context + Tab Navigation Bar */}
      <div className="bc-surface space-y-4 rounded-2xl p-4 sm:p-5">
        {/* Active Site Switcher + Quick Runtime Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-semibold text-[var(--ink-muted)]">Active Site:</span>
            {sites.length > 0 ? (
              <select
                aria-label="Select active site"
                value={selectedSite?.id || ''}
                onChange={(e) => setSelectedSiteId(e.target.value)}
                className="rounded-xl bg-[var(--surface-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.runtime?.state === 'running' ? '● ' : '○ '}
                    {s.name} (/{s.slug})
                    {s.runtime?.port ? ` · :${s.runtime.port}` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-[var(--ink-subtle)]">No sites yet</span>
            )}

            {selectedSite ? (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ${
                    selectedRunning
                      ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                      : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      selectedRunning ? 'animate-pulse bg-[var(--success)]' : 'bg-[var(--ink-subtle)]'
                    }`}
                  />
                  {selectedRunning
                    ? `Running :${selectedSite.runtime?.port}`
                    : selectedSite.runtime?.state === 'sleeping'
                      ? 'Sleeping'
                      : 'Stopped'}
                </span>
                <span className="rounded-full bg-[var(--surface-elevated)] px-2.5 py-1 font-medium text-[var(--ink-muted)]">
                  {selectedSite.status} · {selectedSite.planTier}
                </span>
                {selectedSite.runtime?.pid ? (
                  <span className="hidden font-mono-label text-[var(--ink-subtle)] sm:inline">
                    PID {selectedSite.runtime.pid} · up {formatUptime(selectedSite.runtime.startedAt)}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          {selectedSite ? (
            <div className="flex flex-wrap items-center gap-2">
              {selectedRunning ? (
                <>
                  <a
                    href={selectedSite.runtime?.url || `/preview/${selectedSite.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open :{selectedSite.runtime?.port}
                  </a>
                  <button
                    type="button"
                    disabled={Boolean(selectedBusyAction)}
                    onClick={() => handleRuntimeAction(selectedSite, 'restart')}
                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                  >
                    <RotateCw className={`h-3.5 w-3.5 ${selectedBusyAction === 'restart' ? 'animate-spin' : ''}`} />
                    Restart
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(selectedBusyAction)}
                    onClick={() => handleRuntimeAction(selectedSite, 'stop')}
                    className="bc-btn-outline !px-3 !py-1.5 !text-xs text-[var(--danger)]"
                  >
                    <Square className="h-3 w-3" />
                    Stop
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(selectedBusyAction)}
                  onClick={() => handleRuntimeAction(selectedSite, 'start')}
                  className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                >
                  {selectedBusyAction === 'start' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  Start
                </button>
              )}

              <button
                type="button"
                disabled={Boolean(selectedBusyAction)}
                onClick={() => handleRuntimeAction(selectedSite, 'build-and-launch')}
                className="bc-btn-primary !px-3.5 !py-1.5 !text-xs"
              >
                {selectedBusyAction === 'build-and-launch' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Rocket className="h-3.5 w-3.5" />
                )}
                {selectedBusyAction === 'build-and-launch' ? 'Building...' : 'Build & Launch'}
              </button>
            </div>
          ) : null}
        </div>

        {/* Tab Strip with Sliding Active Pill */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[var(--border)] pt-3.5">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'text-white'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)]'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="bc-admin-tab-pill"
                    transition={BC_SPRING}
                    className="absolute inset-0 rounded-xl bg-[var(--accent)] shadow-sm"
                  />
                ) : null}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
                {tab.badge ? (
                  <span
                    className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--surface-elevated)] text-[var(--accent-text)]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${activeTab}-${activeTab === 'fleet' || activeTab === 'orders' || activeTab === 'blocks' ? 'global' : selectedSite?.slug || 'none'}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: BC_EASE }}
        >
          {/* TAB 1: HOSTING & MULTI-SITE FLEET */}
          {activeTab === 'fleet' ? (
            <div className="space-y-5">
              {/* Fleet Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      { id: 'all', label: `All (${sites.length})` },
                      { id: 'running', label: `Running (${runningSites.length})` },
                      { id: 'stopped', label: `Stopped (${sites.length - runningSites.length})` },
                      { id: 'needs_build', label: `Needs Build (${sites.length - builtSitesCount})` }
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFleetFilter(f.id)}
                      className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        fleetFilter === f.id
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
                    <input
                      type="text"
                      value={fleetSearch}
                      onChange={(e) => setFleetSearch(e.target.value)}
                      placeholder="Filter sites, ports..."
                      className="rounded-xl bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshFleet(false)}
                    disabled={refreshingFleet}
                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingFleet ? 'animate-spin' : ''}`} />
                    Refresh
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="bc-btn-primary !px-3.5 !py-1.5 !text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New Site
                  </button>
                </div>
              </div>

              {/* Collapsible Create New Site Card */}
              <AnimatePresence initial={false}>
                {showCreateForm ? (
                  <motion.div
                    key="create-site-drawer"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.24, ease: BC_EASE }}
                    className="overflow-hidden"
                  >
                    <form
                      onSubmit={handleCreateSite}
                      className="bc-surface grid gap-3 rounded-2xl p-6 sm:grid-cols-12 sm:items-end"
                    >
                      <label className="space-y-1 sm:col-span-4">
                        <span className="text-xs font-semibold text-[var(--ink)]">
                          Business / Site Name *
                        </span>
                        <input
                          required
                          value={siteName}
                          onChange={(e) => setSiteName(e.target.value)}
                          placeholder="e.g. Oak & Hearth Bakery"
                          className="bc-input !py-2 !text-xs"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs font-semibold text-[var(--ink)]">Industry</span>
                        <select
                          value={siteIndustry}
                          onChange={(e) => setSiteIndustry(e.target.value)}
                          className="bc-input !py-2 !text-xs"
                        >
                          <option value="trade">Trade / Services</option>
                          <option value="shop">Online Shop</option>
                          <option value="salon">Salon / Bookings</option>
                          <option value="cafe">Café / Events</option>
                          <option value="agency">Studio / Agency</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs font-semibold text-[var(--ink)]">Style Preset</span>
                        <select
                          value={sitePreset}
                          onChange={(e) => setSitePreset(e.target.value)}
                          className="bc-input !py-2 !text-xs"
                        >
                          <option value="">Industry Default</option>
                          <option value="editorial-light">Editorial Light</option>
                          <option value="warm-craft">Warm Craft</option>
                          <option value="swiss-minimal">Swiss Minimal</option>
                          <option value="modern-saas">Modern Studio</option>
                          <option value="dark-studio">Dark Studio</option>
                          <option value="bold-brutalist">Bold Statement</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-xs font-semibold text-[var(--ink)]">Plan</span>
                        <select
                          value={sitePlan}
                          onChange={(e) => setSitePlan(e.target.value as any)}
                          className="bc-input !py-2 !text-xs"
                        >
                          <option value="essential">Essential (£49/mo)</option>
                          <option value="professional">Professional</option>
                          <option value="commerce">Shop (£74/mo)</option>
                          <option value="growth">Growth (£129/mo)</option>
                        </select>
                      </label>
                      <div className="flex gap-2 sm:col-span-2">
                        <button type="submit" disabled={busy} className="bc-btn-primary w-full !py-2 !text-xs">
                          Create
                        </button>
                      </div>
                    </form>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Multi-Site Hosting Cards */}
              {filteredFleet.length === 0 ? (
                <div className="bc-surface rounded-2xl p-10 text-center text-sm text-[var(--ink-muted)]">
                  No hosted sites match this filter. Click <strong>New Site</strong> to spin one up.
                </div>
              ) : (
                <div className="grid gap-4">
                  {filteredFleet.map((site) => {
                    const isRunning = site.runtime?.state === 'running';
                    const isSelected = selectedSite?.id === site.id;
                    const busyAct = runtimeBusy[site.slug];
                    const livePort = site.runtime?.port || site.port;

                    return (
                      <div
                        key={site.id}
                        onClick={() => setSelectedSiteId(site.id)}
                        className={`bc-surface cursor-pointer rounded-2xl p-5 transition-all ${
                          isSelected ? 'ring-2 ring-[var(--accent-text)]' : ''
                        }`}
                      >
                        <div className="flex flex-col justify-between gap-4 xl:flex-row xl:items-center">
                          {/* Left: Site identity + Live Runtime Telemetry */}
                          <div className="min-w-0 space-y-2">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  isRunning
                                    ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                                    : site.runtime?.state === 'errored'
                                      ? 'bg-[var(--accent-soft)] text-[var(--danger)]'
                                      : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    isRunning
                                      ? 'animate-pulse bg-[var(--success)]'
                                      : site.runtime?.state === 'errored'
                                        ? 'bg-[var(--danger)]'
                                        : 'bg-[var(--ink-subtle)]'
                                  }`}
                                />
                                {isRunning
                                  ? 'Running'
                                  : site.runtime?.state === 'sleeping'
                                    ? 'Sleeping'
                                    : site.runtime?.state === 'errored'
                                      ? 'Error'
                                      : 'Stopped'}
                              </span>

                              <h3 className="truncate text-base font-semibold text-[var(--ink)]">
                                {site.name}
                              </h3>
                              <span className="font-mono-label text-xs text-[var(--ink-subtle)]">
                                /{site.slug}
                              </span>
                              {site.isTemplate ? (
                                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                                  Template
                                </span>
                              ) : null}
                            </div>

                            {/* Telemetry Pills */}
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--ink-muted)]">
                              <span className="font-mono-label">
                                Port:{' '}
                                <strong className="text-[var(--ink)]">
                                  {livePort ? `:${livePort}` : 'Unassigned'}
                                </strong>
                              </span>
                              <span>
                                Build:{' '}
                                <strong
                                  className={
                                    site.hasBuild ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                                  }
                                >
                                  {site.hasBuild ? 'Built' : 'Needs Build'}
                                </strong>
                              </span>
                              <span>
                                Policy:{' '}
                                <strong className="text-[var(--ink)]">
                                  {site.status === 'active' || site.status === 'buyout_grace'
                                    ? 'Always-On'
                                    : 'Auto-Sleep (15m)'}
                                </strong>
                              </span>
                              <span>
                                Status: <strong className="text-[var(--ink)]">{site.status}</strong> ·{' '}
                                {site.planTier}
                              </span>
                              {isRunning && site.runtime?.pid ? (
                                <span className="font-mono-label text-[var(--ink-subtle)]">
                                  PID {site.runtime.pid} · up {formatUptime(site.runtime.startedAt)}
                                </span>
                              ) : null}
                            </div>
                          </div>

                          {/* Right: Inline Hosting + Tab Controls (Zero Page Jumps) */}
                          <div
                            className="flex flex-wrap items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isRunning ? (
                              <>
                                <a
                                  href={site.runtime?.url || `/preview/${site.slug}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                  Live
                                </a>
                                <button
                                  type="button"
                                  disabled={Boolean(busyAct)}
                                  onClick={() => handleRuntimeAction(site, 'stop')}
                                  className="bc-btn-outline !px-2.5 !py-1.5 !text-xs text-[var(--danger)]"
                                >
                                  <Square className="h-3 w-3" />
                                  Stop
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={Boolean(busyAct)}
                                onClick={() => handleRuntimeAction(site, 'start')}
                                className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                              >
                                {busyAct === 'start' ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Play className="h-3.5 w-3.5" />
                                )}
                                Start
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={Boolean(busyAct)}
                              onClick={() => handleRuntimeAction(site, 'build-and-launch')}
                              className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                            >
                              {busyAct === 'build-and-launch' ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Rocket className="h-3.5 w-3.5" />
                              )}
                              {busyAct === 'build-and-launch' ? 'Building...' : 'Build & Launch'}
                            </button>

                            <div className="mx-1 hidden h-5 w-px bg-[var(--border)] sm:block" />

                            <button
                              type="button"
                              onClick={() => jumpToSiteTab(site.id, 'builder')}
                              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                            >
                              <Wand2 className="h-3.5 w-3.5" />
                              Builder
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToSiteTab(site.id, 'domains')}
                              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                            >
                              <Globe className="h-3.5 w-3.5" />
                              Domain
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToSiteTab(site.id, 'database')}
                              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                            >
                              <Database className="h-3.5 w-3.5" />
                              DB
                            </button>
                            <button
                              type="button"
                              onClick={() => jumpToSiteTab(site.id, 'settings')}
                              className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                            >
                              <Settings className="h-3.5 w-3.5" />
                              Settings
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* TAB 2: INLINE VISUAL SITE BUILDER */}
          {activeTab === 'builder' ? (
            selectedSite ? (
              <InlineBuilderTab site={selectedSite} onRuntimeChange={updateSiteRuntimeLocal} />
            ) : (
              <div className="bc-surface rounded-2xl p-10 text-center text-sm text-[var(--ink-muted)]">
                Create or select a site on the Hosting &amp; Fleet tab to open the inline Builder.
              </div>
            )
          ) : null}

          {/* TAB 3: INLINE DOMAINS & SSL */}
          {activeTab === 'domains' ? (
            selectedSite ? (
              <AdminDomainControlPlane
                key={selectedSite.slug}
                slug={selectedSite.slug}
                siteName={selectedSite.name}
                embedded
              />
            ) : (
              <div className="bc-surface rounded-2xl p-10 text-center text-sm text-[var(--ink-muted)]">
                Select a site to manage its domain, Cloudflare SSL, and offsite R2 backups.
              </div>
            )
          ) : null}

          {/* TAB 4: INLINE DATABASE & SNAPSHOTS */}
          {activeTab === 'database' ? (
            selectedSite ? (
              <AdminDatabaseInspector
                key={selectedSite.slug}
                site={{ id: selectedSite.id, slug: selectedSite.slug, name: selectedSite.name }}
                embedded
              />
            ) : (
              <div className="bc-surface rounded-2xl p-10 text-center text-sm text-[var(--ink-muted)]">
                Select a site to inspect its SQLite database tables and snapshots.
              </div>
            )
          ) : null}

          {/* TAB 5: INLINE SITE SETTINGS, ACCESS & SECRETS */}
          {activeTab === 'settings' ? (
            selectedSite ? (
              <div className="grid gap-6 lg:grid-cols-12">
                {/* Left: General Site Settings & Hosting Lifecycle */}
                <div className="space-y-6 lg:col-span-6">
                  <form onSubmit={handleSaveSiteSettings} className="bc-surface space-y-4 rounded-2xl p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
                        <Settings className="h-4 w-4" />
                        <span>Site &amp; Hosting Configuration · {selectedSite.name}</span>
                      </div>
                      <Link
                        href={`/preview/${selectedSite.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent-text)]"
                      >
                        Preview <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>

                    <label className="block space-y-1.5">
                      <span className="text-xs font-semibold text-[var(--ink)]">Display Name</span>
                      <input
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="bc-input"
                      />
                    </label>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5">
                        <span className="text-xs font-semibold text-[var(--ink)]">
                          Hosting Lifecycle Status
                        </span>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="bc-input"
                        >
                          <option value="draft">draft (hidden internal · auto-sleep)</option>
                          <option value="staging">staging (client preview · auto-sleep)</option>
                          <option value="active">active (live · always-on)</option>
                          <option value="past_due">past_due (14-day grace)</option>
                          <option value="buyout_grace">buyout_grace (14-day handover)</option>
                          <option value="suspended">suspended (stopped)</option>
                        </select>
                      </label>

                      <label className="space-y-1.5">
                        <span className="text-xs font-semibold text-[var(--ink)]">Plan Tier</span>
                        <select
                          value={editPlanTier}
                          onChange={(e) => setEditPlanTier(e.target.value)}
                          className="bc-input"
                        >
                          <option value="starter">Starter</option>
                          <option value="essential">Essential (£49/mo)</option>
                          <option value="professional">Professional</option>
                          <option value="commerce">Shop (£74/mo)</option>
                          <option value="growth">Growth (£129/mo)</option>
                        </select>
                      </label>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[var(--ink-muted)]">
                      <input
                        type="checkbox"
                        checked={editIsTemplate}
                        onChange={(e) => setEditIsTemplate(e.target.checked)}
                        className="h-4 w-4 rounded accent-[var(--accent)]"
                      />
                      <span>Mark as reusable Agency Template</span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                      <button type="submit" disabled={busy} className="bc-btn-primary !text-xs">
                        Save Site Settings
                      </button>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCloneSite(selectedSite, false)}
                          className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Duplicate
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCloneSite(selectedSite, true)}
                          className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Save Template
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* 1-Click Client Claim Link */}
                  <div className="bc-surface space-y-4 rounded-2xl p-6">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
                      <Link2 className="h-4 w-4" />
                      <span>1-Click Client Claim &amp; Access</span>
                    </div>
                    <form onSubmit={handleIssueClaim} className="space-y-3">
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
                      <button type="submit" disabled={busy} className="bc-btn-primary w-full !text-xs">
                        Generate Claim &amp; Activate Link
                      </button>
                    </form>

                    {latestClaimUrl ? (
                      <div className="rounded-xl bg-[var(--bg)] p-3.5">
                        <p className="text-[11px] font-semibold text-[var(--success)]">
                          Claim URL ready
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <input
                            readOnly
                            value={latestClaimUrl}
                            className="bc-input !py-1.5 font-mono-label !text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(latestClaimUrl);
                              toast.success('Copied claim URL');
                            }}
                            className="bc-btn-outline shrink-0 !px-2.5 !py-1.5 !text-xs"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Right: Encrypted Secrets Vault + Platform Billing Sweep */}
                <div className="space-y-6 lg:col-span-6">
                  <div className="bc-surface space-y-4 rounded-2xl p-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
                        <KeyRound className="h-4 w-4" />
                        <span>Encrypted Secrets Vault · {selectedSite.name}</span>
                      </div>
                      <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                        AES-256-GCM
                      </span>
                    </div>

                    <form onSubmit={handleSaveSecret} className="space-y-3">
                      <select
                        value={secretName}
                        onChange={(e) => setSecretName(e.target.value)}
                        className="bc-input"
                      >
                        <option value="STRIPE_CONNECT_ACCOUNT_ID">STRIPE_CONNECT_ACCOUNT_ID</option>
                        <option value="RESEND_API_KEY">RESEND_API_KEY</option>
                        <option value="SHIPPO_API_KEY">SHIPPO_API_KEY</option>
                        <option value="TURNSTILE_SECRET_KEY">TURNSTILE_SECRET_KEY</option>
                        <option value="CLOUDFLARE_ANALYTICS_TOKEN">CLOUDFLARE_ANALYTICS_TOKEN</option>
                      </select>
                      <input
                        type="password"
                        required
                        value={secretVal}
                        onChange={(e) => setSecretVal(e.target.value)}
                        placeholder="Paste secret value (encrypted at rest)..."
                        className="bc-input"
                      />
                      <button type="submit" disabled={busy} className="bc-btn-primary w-full !text-xs">
                        Encrypt &amp; Store Secret
                      </button>
                    </form>

                    <div className="space-y-2 border-t border-[var(--border)] pt-4">
                      <p className="text-xs font-semibold text-[var(--ink-muted)]">
                        Stored keys ({secretKeys.length})
                      </p>
                      {secretKeys.length === 0 ? (
                        <p className="text-xs text-[var(--ink-subtle)]">
                          No encrypted secrets stored for this site yet.
                        </p>
                      ) : (
                        secretKeys.map((row) => (
                          <div
                            key={row.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg)] px-3.5 py-2.5 text-xs"
                          >
                            <span className="font-mono-label text-[var(--ink)]">{row.keyName}</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSecret(row.keyName)}
                              className="inline-flex cursor-pointer items-center gap-1 text-[var(--danger)] hover:underline"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Platform Hosting Lifecycle Sweep */}
                  <div className="bc-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
                    <div>
                      <h3 className="text-sm font-semibold text-[var(--ink)]">
                        Billing &amp; Grace Period Enforcement
                      </h3>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        Auto-suspends sites whose 14-day past-due or buyout handover window expired.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={runBillingLifecycleSweep}
                      className="bc-btn-outline !text-xs"
                    >
                      Run Lifecycle Sweep
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bc-surface rounded-2xl p-10 text-center text-sm text-[var(--ink-muted)]">
                Select a site to configure its hosting settings, client access links, and secrets.
              </div>
            )
          ) : null}

          {/* TAB 6: ORDERS & LEADS */}
          {activeTab === 'orders' ? (
            <div className="space-y-6">
              {/* Customer Orders */}
              <section className="bc-surface rounded-2xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-text)]">
                      <Sparkles className="h-4 w-4" />
                      <span>Customer Orders &amp; Specifications ({orders.length})</span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">
                      Paid orders create a hidden internal draft for you to polish in the Builder.
                      Customers never see a draft until you click Send to Customer.
                    </p>
                  </div>
                  <Link href="/start" className="bc-btn-outline !px-3.5 !py-1.5 !text-xs">
                    Preview Order Flow
                  </Link>
                </div>

                {orders.length === 0 ? (
                  <p className="mt-5 rounded-xl bg-[var(--bg)] p-5 text-xs text-[var(--ink-muted)]">
                    No website orders submitted yet.
                  </p>
                ) : (
                  <div className="mt-5 grid gap-4 lg:grid-cols-2">
                    {orders.map((ord) => {
                      const isHiddenDraft =
                        Boolean(ord.siteSlug) && (!ord.siteStatus || ord.siteStatus === 'draft');
                      const isShared =
                        Boolean(ord.siteSlug) &&
                        Boolean(ord.siteStatus) &&
                        ord.siteStatus !== 'draft';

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
                                  Sent to customer (/{ord.siteSlug} · {ord.siteStatus})
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => jumpToSiteTab(ord.siteSlug!, 'builder')}
                                    className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                                  >
                                    <Wand2 className="h-3.5 w-3.5" />
                                    Edit in Builder
                                  </button>
                                  <Link
                                    href={`/preview/${ord.siteSlug}`}
                                    target="_blank"
                                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                                  >
                                    Preview
                                  </Link>
                                </div>
                              </>
                            ) : isHiddenDraft && ord.siteSlug ? (
                              <>
                                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ink-muted)]">
                                  <EyeOff className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                                  Hidden internal draft (/{ord.siteSlug})
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => jumpToSiteTab(ord.siteSlug!, 'builder')}
                                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                                  >
                                    <Wand2 className="h-3.5 w-3.5" />
                                    Polish in Builder
                                  </button>
                                  <button
                                    type="button"
                                    disabled={provisioningOrderId === ord.id}
                                    onClick={() => handleProvisionFromOrder(ord, true)}
                                    className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                                  >
                                    <Send className="h-3.5 w-3.5" />
                                    {provisioningOrderId === ord.id
                                      ? 'Sending...'
                                      : 'Send to Customer'}
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <span className="text-xs text-[var(--ink-subtle)]">
                                  Awaiting studio draft
                                </span>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    disabled={provisioningOrderId === ord.id}
                                    onClick={() => handleProvisionFromOrder(ord, false)}
                                    className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                                  >
                                    <Wand2 className="h-3.5 w-3.5" />
                                    {provisioningOrderId === ord.id
                                      ? 'Creating...'
                                      : 'Create Hidden Draft'}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={provisioningOrderId === ord.id}
                                    onClick={() => handleProvisionFromOrder(ord, true)}
                                    className="bc-btn-primary !px-3 !py-1.5 !text-xs"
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

              {/* Enquiries Inbox */}
              <section className="bc-surface rounded-2xl p-6">
                <h3 className="text-sm font-semibold text-[var(--ink)]">
                  Studio Enquiries ({enquiries.length})
                </h3>
                {enquiries.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--ink-muted)]">No enquiries yet.</p>
                ) : (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {enquiries.map((enq) => (
                      <div key={enq.id} className="rounded-xl bg-[var(--bg)] p-4 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-[var(--ink)]">
                              {enq.businessName || enq.name}
                            </p>
                            <p className="text-[var(--ink-muted)]">
                              {enq.name} · {enq.email}
                            </p>
                          </div>
                          <select
                            value={enq.status}
                            onChange={(e) => updateEnquiryStatus(enq.id, e.target.value)}
                            className="rounded-lg bg-[var(--surface)] px-2 py-1 text-[11px] text-[var(--ink)]"
                          >
                            {['new', 'contacted', 'quoted', 'won', 'archived'].map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>
                        {enq.message ? (
                          <p className="mt-2 leading-relaxed text-[var(--ink-muted)]">{enq.message}</p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}

          {/* TAB 7: INLINE BLOCK LIBRARY */}
          {activeTab === 'blocks' ? (
            <AdminBlockLibrary
              embedded
              sites={sites.map((s) => ({ slug: s.slug, name: s.name }))}
              onOpenBuilder={(slug) => jumpToSiteTab(slug, 'builder')}
            />
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
