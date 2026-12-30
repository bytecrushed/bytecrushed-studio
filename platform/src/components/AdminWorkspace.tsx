'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookmarkPlus,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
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
  Palette,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  RotateCw,
  Save,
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
import { SectionBuilder, type BuilderBridgeControls } from '@/components/SectionBuilder';
import { SiteStyleTab } from '@/components/SiteStyleTab';
import { ViewportSwitcher, type ViewportDevice } from '@/components/ScaledViewportIframe';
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

type AdminTab = 'fleet' | 'settings' | 'builder' | 'style' | 'domains' | 'database' | 'orders' | 'blocks';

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
  viewport,
  onViewportChange,
  onRegisterControls,
  onOpenBlocks,
  onRuntimeChange
}: {
  site: SiteItem;
  viewport: ViewportDevice;
  onViewportChange: (next: ViewportDevice) => void;
  onRegisterControls: (controls: BuilderBridgeControls | null) => void;
  onOpenBlocks: () => void;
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
      <div className="flex flex-col gap-4 lg:h-[calc(100dvh-15.5rem)] lg:min-h-[520px] lg:flex-row">
        <div className="bc-surface hidden w-72 shrink-0 animate-pulse rounded-2xl lg:block" />
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-text)]" />
        </div>
        <div className="bc-surface hidden w-72 shrink-0 animate-pulse rounded-2xl lg:block" />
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
      viewport={viewport}
      onViewportChange={onViewportChange}
      onRegisterControls={onRegisterControls}
      onOpenBlocks={onOpenBlocks}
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
  const [builderViewport, setBuilderViewport] = useState<ViewportDevice>('desktop');
  const [builderControls, setBuilderControls] = useState<BuilderBridgeControls | null>(null);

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
      if (
        (action === 'build' || action === 'build-and-launch') &&
        (activeTab === 'builder' || activeTab === 'style') &&
        selectedSite?.id === site.id &&
        builderControls?.dirty
      ) {
        const saved = await builderControls.save();
        if (!saved) return;
      }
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

  const GLOBAL_TABS: Array<{ id: AdminTab; label: string; icon: any; badge?: number }> = [
    { id: 'fleet', label: 'Sites', icon: Server },
    {
      id: 'orders',
      label: 'Orders',
      icon: Inbox,
      badge: openOrdersCount + enquiries.filter((e) => e.status === 'new').length || undefined
    },
    { id: 'blocks', label: 'Blocks', icon: Layers }
  ];
  const SITE_TABS: Array<{ id: AdminTab; label: string; icon: any }> = [
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'builder', label: 'Builder', icon: Wand2 },
    { id: 'style', label: 'Style', icon: Palette },
    { id: 'domains', label: 'Domains', icon: Globe },
    { id: 'database', label: 'Database', icon: Database }
  ];
  const isSiteScope = SITE_TABS.some((t) => t.id === activeTab);
  const isVisualEditorTab = activeTab === 'builder' || activeTab === 'style';

  const selectedRunning = selectedSite?.runtime?.state === 'running';
  const selectedBusyAction = selectedSite ? runtimeBusy[selectedSite.slug] : undefined;

  return (
    <div className="space-y-4">
      {/* Global navigation (studio-wide) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Studio" className="flex items-center gap-1">
          {GLOBAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === 'fleet' ? activeTab === 'fleet' || isSiteScope : activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active ? 'text-white' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="bc-admin-global-pill"
                    transition={BC_SPRING}
                    className="absolute inset-0 rounded-xl bg-[var(--accent)] shadow-sm"
                  />
                ) : null}
                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
                {tab.badge ? (
                  <span
                    className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] leading-none tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[var(--surface-elevated)] text-[var(--accent-text)]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 text-[11px] text-[var(--ink-muted)] sm:flex">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                runningSites.length > 0 ? 'bg-[var(--success)]' : 'bg-[var(--ink-subtle)]/50'
              }`}
            />
            <strong className="text-[var(--ink)]">{runningSites.length}/{sites.length}</strong> live
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Hammer className="h-3 w-3 text-[var(--ink-subtle)]" />
            <strong className="text-[var(--ink)]">{builtSitesCount}/{sites.length}</strong> built
          </span>
          {runningSites.length > 0 ? (
            <span className="hidden items-center gap-1 font-mono-label text-[var(--accent-text)] lg:inline-flex">
              <Activity className="h-3 w-3" />
              {runningSites.map((s) => `:${s.runtime?.port}`).join(' ')}
            </span>
          ) : null}
        </div>
      </div>

      {/* Site context (only inside a site) */}
      {isSiteScope && selectedSite ? (
        <div className="bc-surface rounded-2xl px-3.5 pt-3 sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('fleet')}
                title="All sites"
                className="bc-btn-outline !p-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
              <select
                aria-label="Switch site"
                value={selectedSite.id}
                onChange={(e) => setSelectedSiteId(e.target.value)}
                className="max-w-[14rem] truncate rounded-xl bg-transparent px-1 py-1 text-sm font-semibold text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent-text)]"
              >
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <span
                title={
                  selectedSite.runtime?.pid
                    ? `PID ${selectedSite.runtime.pid} · up ${formatUptime(selectedSite.runtime.startedAt)}`
                    : undefined
                }
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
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
                  ? `:${selectedSite.runtime?.port}`
                  : selectedSite.runtime?.state === 'sleeping'
                    ? 'Sleeping'
                    : 'Stopped'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {isVisualEditorTab && builderControls ? (
                <button
                  type="button"
                  disabled={builderControls.saving || Boolean(selectedBusyAction)}
                  onClick={() => builderControls.save()}
                  title="Save (⌘S)"
                  className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                >
                  {builderControls.saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{builderControls.saving ? 'Saving' : 'Save'}</span>
                  {builderControls.dirty && !builderControls.saving ? (
                    <span
                      aria-label="Unsaved changes"
                      className="h-1.5 w-1.5 rounded-full bg-[var(--accent-text)]"
                    />
                  ) : null}
                </button>
              ) : null}
              {selectedRunning ? (
                <>
                  <a
                    href={selectedSite.runtime?.url || `/preview/${selectedSite.slug}`}
                    target="_blank"
                    rel="noreferrer"
                    title="Open live"
                    className="bc-btn-outline !p-1.5"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    disabled={Boolean(selectedBusyAction)}
                    onClick={() => handleRuntimeAction(selectedSite, 'restart')}
                    title="Restart"
                    className="bc-btn-outline !p-1.5"
                  >
                    <RotateCw className={`h-3.5 w-3.5 ${selectedBusyAction === 'restart' ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(selectedBusyAction)}
                    onClick={() => handleRuntimeAction(selectedSite, 'stop')}
                    title="Stop"
                    className="bc-btn-outline !p-1.5 text-[var(--danger)]"
                  >
                    <Square className="h-3.5 w-3.5" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={Boolean(selectedBusyAction)}
                  onClick={() => handleRuntimeAction(selectedSite, 'start')}
                  title="Start"
                  className="bc-btn-outline !p-1.5"
                >
                  {selectedBusyAction === 'start' ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
              <button
                type="button"
                disabled={Boolean(selectedBusyAction)}
                onClick={() => handleRuntimeAction(selectedSite, 'build-and-launch')}
                className="bc-btn-primary !px-3 !py-1.5 !text-xs"
              >
                {selectedBusyAction === 'build-and-launch' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Rocket className="h-3.5 w-3.5" />
                )}
                <span>{selectedBusyAction === 'build-and-launch' ? 'Building' : 'Build'}</span>
              </button>
            </div>
          </div>

          <div className="mt-1.5 flex min-h-9 items-center justify-between gap-2">
            <nav aria-label="Site" className="flex items-center gap-1 self-end overflow-x-auto">
              {SITE_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex cursor-pointer items-center gap-1.5 px-3 pb-2.5 pt-1.5 text-xs font-semibold transition-colors ${
                      active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                    {tab.label}
                    {active ? (
                      <motion.span
                        layoutId="bc-admin-site-pill"
                        transition={BC_SPRING}
                        className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[var(--accent)]"
                      />
                    ) : null}
                  </button>
                );
              })}
            </nav>

            {isVisualEditorTab ? (
              <div className="mb-1.5 hidden sm:block">
                <ViewportSwitcher value={builderViewport} onChange={setBuilderViewport} compact />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Active Tab Content */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`${activeTab}-${activeTab === 'fleet' || activeTab === 'orders' || activeTab === 'blocks' ? 'global' : selectedSite?.slug || 'none'}`}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.18, ease: BC_EASE }}
        >
          {/* TAB 1: SITES & HOSTING FLEET */}
          {activeTab === 'fleet' ? (
            <div className="space-y-3.5">
              {/* Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: `All · ${sites.length}` },
                      { id: 'running', label: `Live · ${runningSites.length}` },
                      { id: 'stopped', label: `Stopped · ${sites.length - runningSites.length}` },
                      { id: 'needs_build', label: `Unbuilt · ${sites.length - builtSitesCount}` }
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFleetFilter(f.id)}
                      className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors ${
                        fleetFilter === f.id
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
                    <input
                      type="text"
                      value={fleetSearch}
                      onChange={(e) => setFleetSearch(e.target.value)}
                      placeholder="Filter..."
                      className="w-40 rounded-xl bg-[var(--surface)] py-1.5 pl-8 pr-3 text-xs text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--accent-text)] sm:w-52"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshFleet(false)}
                    disabled={refreshingFleet}
                    title="Refresh"
                    className="bc-btn-outline !p-1.5 !text-xs"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${refreshingFleet ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    New
                  </button>
                </div>
              </div>

              {/* Create Site Drawer */}
              <AnimatePresence initial={false}>
                {showCreateForm ? (
                  <motion.div
                    key="create-site-drawer"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: BC_EASE }}
                    className="overflow-hidden"
                  >
                    <form
                      onSubmit={handleCreateSite}
                      className="bc-surface grid gap-2.5 rounded-2xl p-4 sm:grid-cols-12 sm:items-end"
                    >
                      <label className="space-y-1 sm:col-span-4">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Name</span>
                        <input
                          required
                          value={siteName}
                          onChange={(e) => setSiteName(e.target.value)}
                          placeholder="Oak & Hearth Bakery"
                          className="bc-input !py-1.5 !text-xs"
                        />
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Industry</span>
                        <select
                          value={siteIndustry}
                          onChange={(e) => setSiteIndustry(e.target.value)}
                          className="bc-input !py-1.5 !text-xs"
                        >
                          <option value="trade">Trade</option>
                          <option value="shop">Shop</option>
                          <option value="salon">Salon</option>
                          <option value="cafe">Café</option>
                          <option value="agency">Studio</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Preset</span>
                        <select
                          value={sitePreset}
                          onChange={(e) => setSitePreset(e.target.value)}
                          className="bc-input !py-1.5 !text-xs"
                        >
                          <option value="">Default</option>
                          <option value="editorial-light">Editorial</option>
                          <option value="warm-craft">Warm Craft</option>
                          <option value="swiss-minimal">Swiss</option>
                          <option value="modern-saas">Modern</option>
                          <option value="dark-studio">Dark</option>
                          <option value="bold-brutalist">Bold</option>
                        </select>
                      </label>
                      <label className="space-y-1 sm:col-span-2">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Plan</span>
                        <select
                          value={sitePlan}
                          onChange={(e) => setSitePlan(e.target.value as any)}
                          className="bc-input !py-1.5 !text-xs"
                        >
                          <option value="essential">Essential</option>
                          <option value="professional">Professional</option>
                          <option value="commerce">Shop</option>
                          <option value="growth">Growth</option>
                        </select>
                      </label>
                      <div className="sm:col-span-2">
                        <button type="submit" disabled={busy} className="bc-btn-primary w-full !py-1.5 !text-xs">
                          Create
                        </button>
                      </div>
                    </form>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {/* Dense Hosting List */}
              {filteredFleet.length === 0 ? (
                <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
                  No sites found.
                </div>
              ) : (
                <div className="bc-surface divide-y divide-[var(--border)] overflow-hidden rounded-2xl">
                  {filteredFleet.map((site) => {
                    const isRunning = site.runtime?.state === 'running';
                    const isSelected = selectedSite?.id === site.id;
                    const livePort = site.runtime?.port || site.port;

                    return (
                      <div
                        key={site.id}
                        onClick={() => jumpToSiteTab(site.id, 'settings')}
                        className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors ${
                          isSelected
                            ? 'bg-[var(--accent-soft)]/50'
                            : 'hover:bg-[var(--surface-elevated)]/60'
                        }`}
                      >
                        {/* Left: Status dot + Name + compact badges */}
                        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                          <span
                            title={isRunning ? `Running (${formatUptime(site.runtime?.startedAt)})` : site.runtime?.state || 'stopped'}
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              isRunning
                                ? 'animate-pulse bg-[var(--success)]'
                                : site.runtime?.state === 'errored'
                                  ? 'bg-[var(--danger)]'
                                  : 'bg-[var(--ink-subtle)]/40'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[var(--ink)]">
                                {site.name}
                              </span>
                              <span className="font-mono-label hidden text-[11px] text-[var(--ink-subtle)] sm:inline">
                                /{site.slug}
                              </span>
                              {site.isTemplate ? (
                                <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                                  Template
                                </span>
                              ) : null}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 text-[11px]">
                            <span className="font-mono-label rounded-md bg-[var(--bg)] px-2 py-0.5 text-[var(--ink-muted)]">
                              {livePort ? `:${livePort}` : '—'}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 font-medium ${
                                site.hasBuild
                                  ? 'bg-[var(--bg)] text-[var(--success)]'
                                  : 'bg-[var(--bg)] text-[var(--warning)]'
                              }`}
                            >
                              {site.hasBuild ? 'Built' : 'Unbuilt'}
                            </span>
                            <span className="hidden rounded-md bg-[var(--bg)] px-2 py-0.5 text-[var(--ink-muted)] md:inline">
                              {site.status}
                            </span>
                            <span className="hidden rounded-md bg-[var(--bg)] px-2 py-0.5 text-[var(--ink-subtle)] lg:inline">
                              {site.planTier}
                            </span>
                            {isRunning && site.runtime?.startedAt ? (
                              <span className="hidden font-mono-label text-[10px] text-[var(--ink-subtle)] xl:inline">
                                {formatUptime(site.runtime.startedAt)}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ink-subtle)]" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}

          {/* TAB: INLINE BUILDER */}
          {activeTab === 'builder' ? (
            selectedSite ? (
              <InlineBuilderTab
                site={selectedSite}
                viewport={builderViewport}
                onViewportChange={setBuilderViewport}
                onRegisterControls={setBuilderControls}
                onOpenBlocks={() => setActiveTab('blocks')}
                onRuntimeChange={updateSiteRuntimeLocal}
              />
            ) : (
              <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
                Select a site first.
              </div>
            )
          ) : null}

          {/* TAB: INLINE STYLE */}
          {activeTab === 'style' ? (
            selectedSite ? (
              <SiteStyleTab
                key={selectedSite.slug}
                siteSlug={selectedSite.slug}
                siteName={selectedSite.name}
                viewport={builderViewport}
                onViewportChange={setBuilderViewport}
                onRegisterControls={setBuilderControls}
                onSiteNameChange={(nextName) => {
                  setSites((prev) =>
                    prev.map((s) => (s.id === selectedSite.id ? { ...s, name: nextName } : s))
                  );
                  setEditName(nextName);
                }}
              />
            ) : (
              <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
                Select a site first.
              </div>
            )
          ) : null}

          {/* TAB 3: INLINE DOMAINS */}
          {activeTab === 'domains' ? (
            selectedSite ? (
              <AdminDomainControlPlane
                key={selectedSite.slug}
                slug={selectedSite.slug}
                siteName={selectedSite.name}
                embedded
              />
            ) : (
              <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
                Select a site first.
              </div>
            )
          ) : null}

          {/* TAB 4: INLINE DATABASE */}
          {activeTab === 'database' ? (
            selectedSite ? (
              <AdminDatabaseInspector
                key={selectedSite.slug}
                site={{ id: selectedSite.id, slug: selectedSite.slug, name: selectedSite.name }}
                embedded
              />
            ) : (
              <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
                Select a site first.
              </div>
            )
          ) : null}

          {/* TAB 5: INLINE SETTINGS */}
          {activeTab === 'settings' ? (
            selectedSite ? (
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Left: Site Config & Claim */}
                <div className="space-y-4 lg:col-span-6">
                  <form onSubmit={handleSaveSiteSettings} className="bc-surface space-y-3.5 rounded-2xl p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                        <Settings className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                        <span>General</span>
                      </div>
                      <Link
                        href={`/preview/${selectedSite.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--accent-text)]"
                      >
                        Preview <ExternalLink className="h-3 w-3" />
                      </Link>
                    </div>

                    <label className="block space-y-1">
                      <span className="text-[11px] font-medium text-[var(--ink-muted)]">Name</span>
                      <input
                        required
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="bc-input !py-1.5 !text-xs"
                      />
                    </label>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Status</span>
                        <select
                          value={editStatus}
                          onChange={(e) => setEditStatus(e.target.value)}
                          className="bc-input !py-1.5 !text-xs"
                        >
                          <option value="draft">Draft</option>
                          <option value="staging">Staging</option>
                          <option value="active">Active (Always-On)</option>
                          <option value="past_due">Past due</option>
                          <option value="buyout_grace">Buyout grace</option>
                          <option value="suspended">Suspended</option>
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-[11px] font-medium text-[var(--ink-muted)]">Plan</span>
                        <select
                          value={editPlanTier}
                          onChange={(e) => setEditPlanTier(e.target.value)}
                          className="bc-input !py-1.5 !text-xs"
                        >
                          <option value="starter">Starter</option>
                          <option value="essential">Essential</option>
                          <option value="professional">Professional</option>
                          <option value="commerce">Shop</option>
                          <option value="growth">Growth</option>
                        </select>
                      </label>
                    </div>

                    <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-muted)]">
                      <input
                        type="checkbox"
                        checked={editIsTemplate}
                        onChange={(e) => setEditIsTemplate(e.target.checked)}
                        className="h-3.5 w-3.5 rounded accent-[var(--accent)]"
                      />
                      <span>Template</span>
                    </label>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button type="submit" disabled={busy} className="bc-btn-primary !px-3.5 !py-1.5 !text-xs">
                        Save
                      </button>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCloneSite(selectedSite, false)}
                          className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Clone
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleCloneSite(selectedSite, true)}
                          className="bc-btn-outline !px-2.5 !py-1.5 !text-xs"
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                          Template
                        </button>
                      </div>
                    </div>
                  </form>

                  {/* Client Claim Link */}
                  <div className="bc-surface space-y-3 rounded-2xl p-5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                      <Link2 className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      <span>Client Claim Link</span>
                    </div>
                    <form onSubmit={handleIssueClaim} className="flex flex-wrap gap-2">
                      <input
                        type="email"
                        required
                        value={claimEmail}
                        onChange={(e) => setClaimEmail(e.target.value)}
                        placeholder="client@business.co.uk"
                        className="bc-input flex-1 !py-1.5 !text-xs"
                      />
                      <select
                        value={claimRole}
                        onChange={(e) => setClaimRole(e.target.value as 'owner' | 'staff')}
                        className="bc-input w-28 !py-1.5 !text-xs"
                      >
                        <option value="owner">Owner</option>
                        <option value="staff">Staff</option>
                      </select>
                      <button type="submit" disabled={busy} className="bc-btn-primary !px-3.5 !py-1.5 !text-xs">
                        Generate
                      </button>
                    </form>

                    {latestClaimUrl ? (
                      <div className="flex items-center gap-2 rounded-xl bg-[var(--bg)] p-2.5">
                        <input
                          readOnly
                          value={latestClaimUrl}
                          className="bc-input !py-1 font-mono-label !text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(latestClaimUrl);
                            toast.success('Copied claim URL');
                          }}
                          title="Copy"
                          className="bc-btn-outline shrink-0 !p-1.5"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Right: Secrets + Lifecycle Sweep */}
                <div className="space-y-4 lg:col-span-6">
                  <div className="bc-surface space-y-3 rounded-2xl p-5">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                        <KeyRound className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                        <span>Secrets</span>
                      </div>
                      <span className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                        AES-256
                      </span>
                    </div>

                    <form onSubmit={handleSaveSecret} className="space-y-2.5">
                      <select
                        value={secretName}
                        onChange={(e) => setSecretName(e.target.value)}
                        className="bc-input !py-1.5 !text-xs"
                      >
                        <option value="STRIPE_CONNECT_ACCOUNT_ID">STRIPE_CONNECT_ACCOUNT_ID</option>
                        <option value="RESEND_API_KEY">RESEND_API_KEY</option>
                        <option value="SHIPPO_API_KEY">SHIPPO_API_KEY</option>
                        <option value="TURNSTILE_SECRET_KEY">TURNSTILE_SECRET_KEY</option>
                        <option value="CLOUDFLARE_ANALYTICS_TOKEN">CLOUDFLARE_ANALYTICS_TOKEN</option>
                      </select>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          required
                          value={secretVal}
                          onChange={(e) => setSecretVal(e.target.value)}
                          placeholder="Secret value..."
                          className="bc-input flex-1 !py-1.5 !text-xs"
                        />
                        <button type="submit" disabled={busy} className="bc-btn-primary !px-3.5 !py-1.5 !text-xs">
                          Store
                        </button>
                      </div>
                    </form>

                    {secretKeys.length > 0 ? (
                      <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
                        {secretKeys.map((row) => (
                          <div
                            key={row.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg)] px-3 py-2 text-xs"
                          >
                            <span className="font-mono-label text-[var(--ink)]">{row.keyName}</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSecret(row.keyName)}
                              title="Remove"
                              className="cursor-pointer text-[var(--ink-subtle)] hover:text-[var(--danger)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[var(--ink-subtle)]">No keys stored.</p>
                    )}
                  </div>

                  {/* Lifecycle Sweep */}
                  <div className="bc-surface flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
                    <span
                      title="Auto-suspends sites whose 14-day past-due or buyout handover window expired."
                      className="text-xs font-semibold text-[var(--ink)]"
                    >
                      Billing Grace Sweep
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={runBillingLifecycleSweep}
                      className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                    >
                      Run Sweep
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bc-surface rounded-2xl p-8 text-center text-xs text-[var(--ink-muted)]">
                Select a site first.
              </div>
            )
          ) : null}

          {/* TAB 6: ORDERS & LEADS */}
          {activeTab === 'orders' ? (
            <div className="space-y-4">
              {/* Orders */}
              <section className="bc-surface rounded-2xl p-5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                    <Sparkles className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    <span>Orders ({orders.length})</span>
                  </div>
                  <Link href="/start" className="bc-btn-outline !px-2.5 !py-1 !text-xs">
                    /start
                  </Link>
                </div>

                {orders.length === 0 ? (
                  <p className="mt-4 text-xs text-[var(--ink-subtle)]">No orders yet.</p>
                ) : (
                  <div className="mt-4 grid gap-3 lg:grid-cols-2">
                    {orders.map((ord) => {
                      const isHiddenDraft =
                        Boolean(ord.siteSlug) && (!ord.siteStatus || ord.siteStatus === 'draft');
                      const isShared =
                        Boolean(ord.siteSlug) &&
                        Boolean(ord.siteStatus) &&
                        ord.siteStatus !== 'draft';

                      return (
                        <div key={ord.id} className="space-y-2.5 rounded-xl bg-[var(--bg)] p-4">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <h3 className="truncate text-sm font-semibold text-[var(--ink)]">
                                  {ord.businessName}
                                </h3>
                                <span className="font-mono-label text-[11px] font-semibold text-[var(--ink)]">
                                  £{ord.dueTodayGbp}
                                </span>
                              </div>
                              <p className="truncate text-[11px] text-[var(--ink-muted)]">
                                {ord.customerName} · {ord.customerEmail}
                              </p>
                            </div>

                            <select
                              value={ord.paymentStatus}
                              onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                              className="rounded-lg bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--ink)]"
                            >
                              {['paid', 'reserved', 'pending_quote', 'cancelled'].map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex flex-wrap gap-1 text-[10px]">
                            <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[var(--ink-muted)]">
                              £{ord.buildPriceGbp} + £{ord.monthlyPriceGbp}/mo
                            </span>
                            <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[var(--ink-muted)]">
                              {ord.industry} · {ord.presetId}
                            </span>
                            {ord.selectedModules.map((mod) => (
                              <span
                                key={mod}
                                className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-semibold text-[var(--accent-text)]"
                              >
                                +{mod}
                              </span>
                            ))}
                          </div>

                          {ord.businessSummary ? (
                            <p className="line-clamp-2 text-[11px] text-[var(--ink-muted)]">
                              {ord.businessSummary}
                            </p>
                          ) : null}

                          {ord.customRequest ? (
                            <p className="line-clamp-2 rounded-lg bg-[var(--accent-soft)] px-2.5 py-1.5 text-[11px] text-[var(--ink)]">
                              {ord.customRequest}
                            </p>
                          ) : null}

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            {isShared && ord.siteSlug ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--success)]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  /{ord.siteSlug}
                                </span>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => jumpToSiteTab(ord.siteSlug!, 'builder')}
                                    className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
                                  >
                                    <Wand2 className="h-3 w-3" />
                                    Builder
                                  </button>
                                  <Link
                                    href={`/preview/${ord.siteSlug}`}
                                    target="_blank"
                                    className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                                  >
                                    Preview
                                  </Link>
                                </div>
                              </>
                            ) : isHiddenDraft && ord.siteSlug ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                                  <EyeOff className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                                  Draft · /{ord.siteSlug}
                                </span>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => jumpToSiteTab(ord.siteSlug!, 'builder')}
                                    className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                                  >
                                    <Wand2 className="h-3 w-3" />
                                    Builder
                                  </button>
                                  <button
                                    type="button"
                                    disabled={provisioningOrderId === ord.id}
                                    onClick={() => handleProvisionFromOrder(ord, true)}
                                    className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
                                  >
                                    <Send className="h-3 w-3" />
                                    {provisioningOrderId === ord.id ? 'Sending' : 'Send'}
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <span className="text-[11px] text-[var(--ink-subtle)]">Pending</span>
                                <div className="flex gap-1.5">
                                  <button
                                    type="button"
                                    disabled={provisioningOrderId === ord.id}
                                    onClick={() => handleProvisionFromOrder(ord, false)}
                                    className="bc-btn-outline !px-2.5 !py-1 !text-[11px]"
                                  >
                                    <Wand2 className="h-3 w-3" />
                                    Draft
                                  </button>
                                  <button
                                    type="button"
                                    disabled={provisioningOrderId === ord.id}
                                    onClick={() => handleProvisionFromOrder(ord, true)}
                                    className="bc-btn-primary !px-2.5 !py-1 !text-[11px]"
                                  >
                                    <Send className="h-3 w-3" />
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

              {/* Enquiries */}
              <section className="bc-surface rounded-2xl p-5">
                <h3 className="text-xs font-semibold text-[var(--ink)]">
                  Enquiries ({enquiries.length})
                </h3>
                {enquiries.length === 0 ? (
                  <p className="mt-3 text-xs text-[var(--ink-subtle)]">No enquiries.</p>
                ) : (
                  <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                    {enquiries.map((enq) => (
                      <div key={enq.id} className="rounded-xl bg-[var(--bg)] p-3.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[var(--ink)]">
                              {enq.businessName || enq.name}
                            </p>
                            <p className="truncate text-[11px] text-[var(--ink-muted)]">
                              {enq.email}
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
                          <p className="mt-1.5 line-clamp-2 text-[11px] text-[var(--ink-muted)]">
                            {enq.message}
                          </p>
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
