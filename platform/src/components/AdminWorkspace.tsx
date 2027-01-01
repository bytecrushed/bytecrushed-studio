'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminSiteCapabilities from '@/components/AdminSiteCapabilities';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BookmarkPlus,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  ExternalLink,
  Globe,
  Hammer,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  Palette,
  PanelLeft,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  RotateCw,
  Save,
  Search,
  Server,
  Settings,
  Square,
  Trash2,
  Wand2,
  X
} from 'lucide-react';
import { toast } from 'sonner';
import { BC_EASE, BC_SPRING } from '@/components/motion/MotionPrimitives';
import { SectionBuilder, type BuilderBridgeControls } from '@/components/SectionBuilder';
import { SiteStyleTab } from '@/components/SiteStyleTab';
import { ViewportSwitcher, type ViewportDevice } from '@/components/ScaledViewportIframe';
import { AdminDomainControlPlane } from '@/components/AdminDomainControlPlane';
import { AdminDatabaseInspector } from '@/components/AdminDatabaseInspector';
import { AdminBlockLibrary } from '@/components/AdminBlockLibrary';
import { AdminGlobalSettings } from '@/components/AdminGlobalSettings';
import { AdminEmailFleetTab } from '@/components/AdminEmailFleetTab';
import { AdminSiteChatView } from '@/components/AdminSiteChatView';
import { ChatThread } from '@/components/ChatThread';
import type { AdminThreadSummaries, ThreadSummary } from '@/lib/messages';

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
  approvedForLaunchAt?: string | null;
  pastDueSince?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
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

export interface ProjectOrderItem {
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

type StudioSection = 'sites' | 'email' | 'blocks' | 'global_settings';
type SiteTab = 'chat' | 'builder' | 'style' | 'domains' | 'database' | 'settings';

interface UnifiedListItem {
  key: string; // "site:<id>" or "order:<id>"
  kind: 'site' | 'order';
  site: SiteItem | null;
  order: ProjectOrderItem | null;
  title: string;
  unreadCount: number;
  actionLabel: string | null;
  subtitle: string;
  isLive: boolean;
  isDraft: boolean;
  sortTs: number;
}

const EMPTY_SUMMARIES: AdminThreadSummaries = {
  bySiteId: {},
  byOrderId: {},
  totalUnread: 0
};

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

function getNextActionLabel(site: SiteItem | null, order: ProjectOrderItem | null): string | null {
  if (order && !site) {
    if (order.paymentStatus === 'pending_quote') return 'Quote';
    if (order.paymentStatus === 'reserved') return 'Payment';
    if (order.paymentStatus === 'paid') return 'Build';
  }
  if (site) {
    if (site.status === 'draft' && order) return 'Preview';
    if (site.status === 'staging' && site.approvedForLaunchAt) return 'Go live';
    if (site.status === 'past_due') return 'Overdue';
  }
  return null;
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
  initialOrders = [],
  initialThreadSummaries = EMPTY_SUMMARIES
}: {
  initialSites: SiteItem[];
  initialEnquiries: EnquiryItem[];
  initialOrders?: ProjectOrderItem[];
  initialThreadSummaries?: AdminThreadSummaries;
}) {
  const [studioSection, setStudioSection] = useState<StudioSection>('sites');
  const [siteTab, setSiteTab] = useState<SiteTab>('chat');
  const [sites, setSites] = useState<SiteItem[]>(initialSites);
  const [enquiries, setEnquiries] = useState<EnquiryItem[]>(initialEnquiries);
  const [orders, setOrders] = useState<ProjectOrderItem[]>(initialOrders);
  const [threadSummaries, setThreadSummaries] = useState<AdminThreadSummaries>(initialThreadSummaries);

  const [selectedKey, setSelectedKey] = useState<string>(() => {
    if (initialSites[0]) return `site:${initialSites[0].id}`;
    const firstOrder = initialOrders.find((o) => !o.siteId && o.paymentStatus !== 'cancelled');
    if (firstOrder) return `order:${firstOrder.id}`;
    return '';
  });
  const [selectedEnquiryId, setSelectedEnquiryId] = useState<string | null>(null);

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
  const [enquiriesOpen, setEnquiriesOpen] = useState(false);
  const [builderViewport, setBuilderViewport] = useState<ViewportDevice>('desktop');
  const [builderControls, setBuilderControls] = useState<BuilderBridgeControls | null>(null);

  // Sidebar filters & runtime busy map
  const [listFilter, setListFilter] = useState<'all' | 'unread' | 'live' | 'drafts'>('all');
  const [listSearch, setListSearch] = useState('');
  const [runtimeBusy, setRuntimeBusy] = useState<Record<string, string>>({});
  const [refreshingFleet, setRefreshingFleet] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create site form
  const [siteName, setSiteName] = useState('');
  const [siteIndustry, setSiteIndustry] = useState('trade');
  const [sitePreset, setSitePreset] = useState('');
  const [sitePlan, setSitePlan] = useState<'starter' | 'essential' | 'professional' | 'commerce' | 'growth'>('essential');

  // Secrets & claims
  const [secretKeys, setSecretKeys] = useState<SecretKeyRow[]>([]);
  const [claimEmail, setClaimEmail] = useState('');
  const [claimRole, setClaimRole] = useState<'owner' | 'staff'>('owner');
  const [latestClaimUrl, setLatestClaimUrl] = useState('');
  const [secretName, setSecretName] = useState('STRIPE_CONNECT_ACCOUNT_ID');
  const [secretVal, setSecretVal] = useState('');
  const [busy, setBusy] = useState(false);

  // Map orders to sites
  const orderBySiteId = useMemo(() => {
    const map = new Map<string, ProjectOrderItem>();
    for (const o of orders) {
      if (o.siteId && o.paymentStatus !== 'cancelled' && !map.has(o.siteId)) {
        map.set(o.siteId, o);
      }
    }
    return map;
  }, [orders]);

  // Build unified sites + pre-site orders list, sorted by unread > pending action > latest activity
  const unifiedItems = useMemo<UnifiedListItem[]>(() => {
    const items: UnifiedListItem[] = [];

    for (const s of sites) {
      const ord = orderBySiteId.get(s.id) || null;
      const sum: ThreadSummary | undefined =
        threadSummaries.bySiteId[s.id] || (ord ? threadSummaries.byOrderId[ord.id] : undefined);
      const unreadCount = sum?.unreadCount || 0;
      const actionLabel = getNextActionLabel(s, ord);
      const isLive = s.runtime?.state === 'running';
      const isDraft = s.status === 'draft' || s.status === 'staging';
      const subtitle = sum?.lastMessageBody
        ? `${sum.lastSenderRole === 'admin' ? 'You: ' : ''}${sum.lastMessageBody}`
        : actionLabel === 'Preview'
          ? 'Draft hidden · ready to share'
          : actionLabel === 'Go live'
            ? 'Client approved for launch'
            : isLive && s.runtime?.port
              ? `Live · :${s.runtime.port}`
              : `${s.status} · ${s.industry}`;
      const tsStr = sum?.lastMessageAt || s.updatedAt || s.createdAt || ord?.createdAt || '';
      const sortTs = tsStr ? Date.parse(tsStr) || 0 : 0;

      items.push({
        key: `site:${s.id}`,
        kind: 'site',
        site: s,
        order: ord,
        title: s.name,
        unreadCount,
        actionLabel,
        subtitle,
        isLive,
        isDraft,
        sortTs
      });
    }

    for (const o of orders) {
      if (o.siteId || o.paymentStatus === 'cancelled') continue;
      const sum: ThreadSummary | undefined = threadSummaries.byOrderId[o.id];
      const unreadCount = sum?.unreadCount || 0;
      const actionLabel = getNextActionLabel(null, o);
      const subtitle = sum?.lastMessageBody
        ? `${sum.lastSenderRole === 'admin' ? 'You: ' : ''}${sum.lastMessageBody}`
        : o.paymentStatus === 'paid'
          ? `Paid £${o.dueTodayGbp} · Ready to build`
          : o.paymentStatus === 'reserved'
            ? `£${o.dueTodayGbp} due · Reserved`
            : o.customRequest
              ? o.customRequest
              : 'Custom quote requested';
      const tsStr = sum?.lastMessageAt || o.createdAt || '';
      const sortTs = tsStr ? Date.parse(tsStr) || 0 : 0;

      items.push({
        key: `order:${o.id}`,
        kind: 'order',
        site: null,
        order: o,
        title: o.businessName,
        unreadCount,
        actionLabel,
        subtitle,
        isLive: false,
        isDraft: true,
        sortTs
      });
    }

    items.sort((a, b) => {
      const aUnread = a.unreadCount > 0 ? 1 : 0;
      const bUnread = b.unreadCount > 0 ? 1 : 0;
      if (aUnread !== bUnread) return bUnread - aUnread;
      const aAct = a.actionLabel ? 1 : 0;
      const bAct = b.actionLabel ? 1 : 0;
      if (aAct !== bAct) return bAct - aAct;
      return b.sortTs - a.sortTs;
    });

    return items;
  }, [sites, orders, orderBySiteId, threadSummaries]);

  const filteredItems = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return unifiedItems.filter((item) => {
      if (listFilter === 'unread' && item.unreadCount === 0 && !item.actionLabel) return false;
      if (listFilter === 'live' && !item.isLive) return false;
      if (listFilter === 'drafts' && !item.isDraft) return false;
      if (q) {
        const hay = `${item.title} ${item.site?.slug || ''} ${item.order?.customerName || ''} ${item.order?.customerEmail || ''} ${item.subtitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedItems, listFilter, listSearch]);

  const selectedItem = useMemo(
    () => unifiedItems.find((i) => i.key === selectedKey) || unifiedItems[0] || null,
    [unifiedItems, selectedKey]
  );

  // Pick initial highest-priority item on first render
  useEffect(() => {
    if (!selectedKey && unifiedItems[0]) {
      setSelectedKey(unifiedItems[0].key);
    }
  }, [selectedKey, unifiedItems]);

  const selectedSite = selectedItem?.site || null;
  const selectedOrder = selectedItem?.order || null;

  const plainEnquiries = useMemo(() => {
    const orderIds = new Set(orders.map((o) => o.id));
    return enquiries.filter((e) => {
      if (e.status !== 'new') return false;
      return !Array.from(orderIds).some((id) => e.message.includes(id));
    });
  }, [enquiries, orders]);

  const selectedEnquiry = useMemo(
    () => (selectedEnquiryId ? enquiries.find((e) => e.id === selectedEnquiryId) || null : null),
    [enquiries, selectedEnquiryId]
  );

  // Inline site settings state synced to selectedSite
  const [editName, setEditName] = useState(selectedSite?.name || '');
  const [editStatus, setEditStatus] = useState(selectedSite?.status || 'draft');
  const [editPlanTier, setEditPlanTier] = useState(selectedSite?.planTier || 'essential');
  const [editIsTemplate, setEditIsTemplate] = useState(Boolean(selectedSite?.isTemplate));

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
    if (studioSection === 'sites' && siteTab === 'settings' && selectedSite?.id) {
      refreshSecrets(selectedSite.id);
    }
  }, [studioSection, siteTab, selectedSite?.id, refreshSecrets]);

  const refreshFleet = useCallback(async (silent = false) => {
    if (!silent) setRefreshingFleet(true);
    try {
      const res = await fetch('/api/admin/sites', { cache: 'no-store' });
      const out = await res.json();
      if (res.ok) {
        if (Array.isArray(out.sites)) setSites(out.sites);
        if (Array.isArray(out.orders)) setOrders(out.orders);
        if (Array.isArray(out.enquiries)) setEnquiries(out.enquiries);
        if (out.threadSummaries) setThreadSummaries(out.threadSummaries);
      }
    } catch {
      // ignore transient poll failure
    } finally {
      if (!silent) setRefreshingFleet(false);
    }
  }, []);

  // Poll live fleet runtime, orders, and unread counts every 15s
  useEffect(() => {
    const timer = setInterval(() => {
      refreshFleet(true);
    }, 15000);
    return () => clearInterval(timer);
  }, [refreshFleet]);

  function selectProjectItem(item: UnifiedListItem, tab: SiteTab = 'chat') {
    setSelectedEnquiryId(null);
    setSelectedKey(item.key);
    const nextTab = item.site ? tab : 'chat';
    setSiteTab(nextTab);
    if (nextTab === 'chat') {
      setChatDrawerOpen(false);
      setSidebarCollapsed(false);
    }
  }

  function openSiteTab(tab: SiteTab) {
    if (!selectedSite && tab !== 'chat') return;
    setSiteTab(tab);
    if (tab === 'builder' || tab === 'style') {
      setSidebarCollapsed(true);
    } else if (tab === 'chat') {
      setChatDrawerOpen(false);
      setSidebarCollapsed(false);
    }
  }

  function jumpToSiteTab(siteIdOrSlug: string, tab: SiteTab) {
    const match = sites.find((s) => s.id === siteIdOrSlug || s.slug === siteIdOrSlug);
    if (match) {
      setSelectedEnquiryId(null);
      setSelectedKey(`site:${match.id}`);
    }
    setStudioSection('sites');
    setSiteTab(tab);
    if (tab === 'builder' || tab === 'style') setSidebarCollapsed(true);
  }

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
        (siteTab === 'builder' || siteTab === 'style') &&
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
        setSites((prev) => prev.map((s) => (s.id === selectedSite.id ? { ...s, ...out.site } : s)));
      }
      toast.success(`Saved settings for ${editName}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleGoLive(siteSlug: string) {
    const res = await fetch(`/api/admin/sites/${encodeURIComponent(siteSlug)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'active' })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(out.error || 'Could not take site live');
      return;
    }
    toast.success('Site is live');
    await refreshFleet(true);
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
      setSelectedEnquiryId(null);
      setSelectedKey(`site:${out.site.id}`);
      setSiteTab('chat');
      setSiteName('');
      setShowCreateForm(false);
      toast.success(`Created "${out.site.name}"`);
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
      setSelectedEnquiryId(null);
      setSelectedKey(`site:${out.site.id}`);
      toast.success(
        isTemplate
          ? `Saved sanitized Agency Template "${out.site.name}"`
          : `Duplicated "${out.site.name}"`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleIssueClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSite) return;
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
    if (!selectedSite) return;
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

  async function handleProvisionFromOrder(
    order: ProjectOrderItem,
    shareWithCustomer: boolean,
    message?: string
  ) {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(order.id)}/provision`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shareWithCustomer, message })
    });
    const out = await res.json();
    if (!res.ok) {
      toast.error(out.error || 'Could not update site from brief');
      return;
    }

    setSites((prev) => {
      const exists = prev.some((s) => s.id === out.site.id);
      if (exists) {
        return prev.map((s) => (s.id === out.site.id ? { ...s, ...out.site } : s));
      }
      return [out.site, ...prev];
    });
    setSelectedKey(`site:${out.site.id}`);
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
      toast.success(`Created draft "${out.site.name}" — Builder & Style unlocked`);
    } else {
      toast.success(`Preview shared & message sent to ${order.customerEmail}`);
    }
    await refreshFleet(true);
  }

  async function handleUpdateOrderStatus(orderId: string, paymentStatus: string) {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentStatus })
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      toast.error(out.error || 'Could not update order');
      return;
    }
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, paymentStatus } : o)));
    toast.success(`Order marked ${paymentStatus}`);
    await refreshFleet(true);
  }

  async function updateEnquiryStatus(id: string, status: string) {
    const res = await fetch('/api/admin/enquiries', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, status })
    });
    if (res.ok) {
      setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
      if (selectedEnquiryId === id) setSelectedEnquiryId(null);
      toast.success(`Enquiry marked ${status}`);
    }
  }

  const runningSites = useMemo(() => sites.filter((s) => s.runtime?.state === 'running'), [sites]);
  const builtSitesCount = useMemo(() => sites.filter((s) => s.hasBuild).length, [sites]);
  const actionCount = useMemo(
    () => unifiedItems.filter((i) => i.unreadCount > 0 || Boolean(i.actionLabel)).length + plainEnquiries.length,
    [unifiedItems, plainEnquiries.length]
  );

  const GLOBAL_TABS: Array<{ id: StudioSection; label: string; icon: any; badge?: number }> = [
    { id: 'sites', label: 'Sites', icon: Server, badge: actionCount || undefined },
    { id: 'email', label: 'Email', icon: Mail },
    { id: 'blocks', label: 'Blocks', icon: Layers },
    { id: 'global_settings', label: 'Settings', icon: Settings }
  ];

  const SITE_TABS: Array<{ id: SiteTab; label: string; icon: any; badge?: number }> = [
    { id: 'chat', label: 'Chat', icon: MessageCircle, badge: selectedItem?.unreadCount || undefined },
    { id: 'builder', label: 'Builder', icon: Wand2 },
    { id: 'style', label: 'Style', icon: Palette },
    { id: 'domains', label: 'Domains', icon: Globe },
    { id: 'database', label: 'Database', icon: Database },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  const isVisualEditorTab = siteTab === 'builder' || siteTab === 'style';
  const selectedRunning = selectedSite?.runtime?.state === 'running';
  const selectedBusyAction = selectedSite ? runtimeBusy[selectedSite.slug] : undefined;

  return (
    <div className="space-y-4">
      {/* Studio Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Studio" className="flex items-center gap-1">
          {GLOBAL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = studioSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStudioSection(tab.id)}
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

        <div className="flex items-center gap-3 text-[11px] text-[var(--ink-muted)]">
          <span className="hidden items-center gap-1.5 tabular-nums sm:inline-flex">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                runningSites.length > 0 ? 'bg-[var(--success)]' : 'bg-[var(--ink-subtle)]/50'
              }`}
            />
            <strong className="text-[var(--ink)]">{runningSites.length}/{sites.length}</strong> live
          </span>
          <span className="hidden items-center gap-1 tabular-nums sm:inline-flex">
            <Hammer className="h-3 w-3 text-[var(--ink-subtle)]" />
            <strong className="text-[var(--ink)]">{builtSitesCount}/{sites.length}</strong> built
          </span>
          {runningSites.length > 0 ? (
            <span className="hidden items-center gap-1 font-mono-label text-[var(--accent-text)] lg:inline-flex">
              <Activity className="h-3 w-3" />
              {runningSites.map((s) => `:${s.runtime?.port}`).join(' ')}
            </span>
          ) : null}
          <Link
            href="/admin/apps"
            className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            Custom apps
          </Link>
          <Link
            href="/workspace?view=mine"
            className="rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--ink)]"
          >
            My websites
          </Link>
        </div>
      </div>

      {/* SECTION: SITES (Site-first, Chat-centered Master–Detail) */}
      {studioSection === 'sites' ? (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          {/* Left Unified Sites & Chat Sidebar */}
          {!sidebarCollapsed ? (
            <aside className="bc-surface flex w-full shrink-0 flex-col overflow-hidden rounded-2xl lg:w-72 xl:w-80 lg:max-h-[calc(100dvh-10rem)]">
              {/* Sidebar header */}
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[var(--ink)]">
                  Sites ({unifiedItems.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => refreshFleet(false)}
                    disabled={refreshingFleet}
                    title="Refresh"
                    className="bc-btn-outline !p-1.5"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingFleet ? 'animate-spin' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="bc-btn-primary !px-2 !py-1 !text-[11px]"
                  >
                    <Plus className="h-3 w-3" />
                    New
                  </button>
                </div>
              </div>

              {/* Inline Create Site Form */}
              <AnimatePresence initial={false}>
                {showCreateForm ? (
                  <motion.form
                    key="sidebar-create-form"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.16, ease: BC_EASE }}
                    onSubmit={handleCreateSite}
                    className="space-y-2 overflow-hidden border-b border-[var(--border)] bg-[var(--bg)]/60 p-3"
                  >
                    <input
                      required
                      value={siteName}
                      onChange={(e) => setSiteName(e.target.value)}
                      placeholder="Oak & Hearth Bakery"
                      className="bc-input w-full !py-1.5 !text-xs"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <select
                        value={siteIndustry}
                        onChange={(e) => setSiteIndustry(e.target.value)}
                        className="bc-input !py-1 !text-[11px]"
                      >
                        <option value="trade">Trade</option>
                        <option value="shop">Shop</option>
                        <option value="salon">Salon</option>
                        <option value="cafe">Café</option>
                        <option value="agency">Studio</option>
                      </select>
                      <select
                        value={sitePlan}
                        onChange={(e) => setSitePlan(e.target.value as any)}
                        className="bc-input !py-1 !text-[11px]"
                      >
                        <option value="essential">Essential</option>
                        <option value="professional">Professional</option>
                        <option value="commerce">Shop</option>
                        <option value="growth">Growth</option>
                      </select>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className="bc-btn-outline !px-2 !py-1 !text-[11px]"
                      >
                        Cancel
                      </button>
                      <button type="submit" disabled={busy} className="bc-btn-primary !px-2.5 !py-1 !text-[11px]">
                        Create
                      </button>
                    </div>
                  </motion.form>
                ) : null}
              </AnimatePresence>

              {/* Search & filters */}
              <div className="space-y-2 border-b border-[var(--border)] p-2.5">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-subtle)]" />
                  <input
                    type="text"
                    value={listSearch}
                    onChange={(e) => setListSearch(e.target.value)}
                    placeholder="Search sites or clients..."
                    className="bc-input w-full !py-1.5 !pl-8 !text-xs"
                  />
                </div>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'unread', label: 'Action' },
                      { id: 'live', label: 'Live' },
                      { id: 'drafts', label: 'Drafts' }
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setListFilter(f.id)}
                      className={`cursor-pointer rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors ${
                        listFilter === f.id
                          ? 'bg-[var(--accent)] text-white'
                          : 'bg-[var(--bg)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Site & Order List */}
              <div className="flex-1 divide-y divide-[var(--border)] overflow-y-auto">
                {filteredItems.length === 0 ? (
                  <p className="px-4 py-8 text-center text-xs text-[var(--ink-subtle)]">
                    No matching sites.
                  </p>
                ) : (
                  filteredItems.map((item) => {
                    const active = !selectedEnquiryId && selectedItem?.key === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => selectProjectItem(item, 'chat')}
                        className={`flex w-full cursor-pointer items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors ${
                          active ? 'bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-elevated)]/60'
                        }`}
                      >
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            item.kind === 'order'
                              ? 'bg-[var(--warning)]'
                              : item.isLive
                                ? 'animate-pulse bg-[var(--success)]'
                                : item.site?.runtime?.state === 'errored'
                                  ? 'bg-[var(--danger)]'
                                  : 'bg-[var(--ink-subtle)]/40'
                          }`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="truncate text-[13px] font-semibold text-[var(--ink)]">
                              {item.title}
                            </span>
                            {item.unreadCount > 0 ? (
                              <span className="shrink-0 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white tabular-nums">
                                {item.unreadCount}
                              </span>
                            ) : item.actionLabel ? (
                              <span className="shrink-0 rounded-md bg-[var(--bg)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)]">
                                {item.actionLabel}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[var(--ink-muted)]">
                            {item.subtitle}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Plain Contact Enquiries */}
              {plainEnquiries.length > 0 ? (
                <div className="border-t border-[var(--border)] bg-[var(--bg)]/40">
                  <button
                    type="button"
                    onClick={() => setEnquiriesOpen((v) => !v)}
                    className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  >
                    <span>Enquiries ({plainEnquiries.length})</span>
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${enquiriesOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {enquiriesOpen ? (
                    <div className="divide-y divide-[var(--border)] border-t border-[var(--border)]">
                      {plainEnquiries.map((enq) => (
                        <button
                          key={enq.id}
                          type="button"
                          onClick={() => setSelectedEnquiryId(enq.id)}
                          className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left text-xs ${
                            selectedEnquiryId === enq.id
                              ? 'bg-[var(--accent-soft)]'
                              : 'hover:bg-[var(--surface-elevated)]/60'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[var(--ink)]">
                              {enq.businessName || enq.name}
                            </div>
                            <div className="truncate text-[10px] text-[var(--ink-subtle)]">{enq.message}</div>
                          </div>
                          <Mail className="h-3 w-3 shrink-0 text-[var(--ink-subtle)]" />
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </aside>
          ) : null}

          {/* Right Active Site Workspace */}
          <div className="min-w-0 flex-1 space-y-3">
            {selectedEnquiry ? (
              <div className="bc-surface space-y-4 rounded-2xl p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    {sidebarCollapsed ? (
                      <button
                        type="button"
                        onClick={() => setSidebarCollapsed(false)}
                        title="Show sites sidebar"
                        className="bc-btn-outline !p-1.5"
                      >
                        <PanelLeft className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <div>
                      <p className="font-mono-label text-[10px] uppercase text-[var(--accent-text)]">
                        Contact Enquiry
                      </p>
                      <h2 className="font-display mt-1 text-2xl text-[var(--ink)]">
                        {selectedEnquiry.businessName || selectedEnquiry.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                        {selectedEnquiry.name} · {selectedEnquiry.email}
                        {selectedEnquiry.budget ? ` · ${selectedEnquiry.budget}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`mailto:${selectedEnquiry.email}`}
                      className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                    >
                      <Mail className="h-3.5 w-3.5" /> Email
                    </a>
                    <button
                      type="button"
                      onClick={() => updateEnquiryStatus(selectedEnquiry.id, 'contacted')}
                      className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Mark contacted
                    </button>
                  </div>
                </div>
                <p className="whitespace-pre-wrap rounded-xl bg-[var(--bg)] p-4 text-sm leading-relaxed text-[var(--ink)]">
                  {selectedEnquiry.message}
                </p>
              </div>
            ) : selectedItem ? (
              <>
                {/* Compact Site Header */}
                <div className="bc-surface rounded-2xl px-3.5 pt-3 sm:px-5">
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSidebarCollapsed((v) => !v)}
                        title={sidebarCollapsed ? 'Show sites sidebar' : 'Collapse sidebar'}
                        className="bc-btn-outline hidden !p-1.5 lg:inline-flex"
                      >
                        <PanelLeft className="h-3.5 w-3.5" />
                      </button>
                      <h2 className="truncate text-sm font-semibold text-[var(--ink)]">
                        {selectedItem.title}
                      </h2>
                      <span
                        title={
                          selectedSite?.runtime?.pid
                            ? `PID ${selectedSite.runtime.pid} · up ${formatUptime(selectedSite.runtime.startedAt)}`
                            : undefined
                        }
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          selectedRunning
                            ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                            : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            selectedRunning
                              ? 'animate-pulse bg-[var(--success)]'
                              : selectedItem.kind === 'order'
                                ? 'bg-[var(--warning)]'
                                : 'bg-[var(--ink-subtle)]'
                          }`}
                        />
                        {selectedItem.kind === 'order'
                          ? selectedOrder?.paymentStatus.replace('_', ' ')
                          : selectedRunning
                            ? `:${selectedSite?.runtime?.port}`
                            : selectedSite?.runtime?.state === 'sleeping'
                              ? 'Sleeping'
                              : selectedSite?.status || 'Stopped'}
                      </span>
                      {selectedOrder ? (
                        <span className="hidden truncate text-[11px] text-[var(--ink-subtle)] md:inline">
                          {selectedOrder.customerName}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isVisualEditorTab && builderControls && selectedSite ? (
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

                      {siteTab !== 'chat' && selectedSite ? (
                        <button
                          type="button"
                          onClick={() => setChatDrawerOpen((v) => !v)}
                          title="Toggle chat drawer"
                          className={`!px-2.5 !py-1.5 !text-xs ${
                            chatDrawerOpen ? 'bc-btn-primary' : 'bc-btn-outline'
                          }`}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">Chat</span>
                          {selectedItem.unreadCount > 0 ? (
                            <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] leading-none text-white tabular-nums">
                              {selectedItem.unreadCount}
                            </span>
                          ) : null}
                        </button>
                      ) : null}

                      {selectedSite ? (
                        <>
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
                        </>
                      ) : null}
                    </div>
                  </div>

                  {/* Site Sub-Tabs (Chat first & default) */}
                  <div className="mt-1.5 flex min-h-9 items-center justify-between gap-2">
                    <nav aria-label="Site" className="flex items-center gap-1 self-end overflow-x-auto">
                      {(selectedSite ? SITE_TABS : [SITE_TABS[0]]).map((t) => {
                        const Icon = t.icon;
                        const active = siteTab === t.id;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => openSiteTab(t.id)}
                            className={`relative inline-flex cursor-pointer items-center gap-1.5 px-3 pb-2.5 pt-1.5 text-xs font-semibold transition-colors ${
                              active ? 'text-[var(--ink)]' : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--accent-text)]' : ''}`} />
                            {t.label}
                            {t.badge ? (
                              <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] leading-none text-white tabular-nums">
                                {t.badge}
                              </span>
                            ) : null}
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
                      {!selectedSite ? (
                        <span className="ml-2 pb-2.5 pt-1.5 text-[11px] text-[var(--ink-subtle)]">
                          Builder &amp; Settings unlock once draft is created
                        </span>
                      ) : null}
                    </nav>

                    {isVisualEditorTab && selectedSite ? (
                      <div className="mb-1.5 hidden sm:block">
                        <ViewportSwitcher value={builderViewport} onChange={setBuilderViewport} compact />
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Active Site Tab + Optional Docked Chat Drawer */}
                <div className="flex flex-col gap-3 xl:flex-row xl:items-start">
                  <div className="min-w-0 flex-1">
                    {siteTab === 'chat' ? (
                      <AdminSiteChatView
                        site={selectedSite}
                        order={selectedOrder}
                        onOpenTab={(t) => openSiteTab(t)}
                        onProvisionOrder={handleProvisionFromOrder}
                        onUpdateOrderStatus={handleUpdateOrderStatus}
                        onGoLive={handleGoLive}
                        onChatActivity={() => refreshFleet(true)}
                      />
                    ) : null}

                    {siteTab === 'builder' && selectedSite ? (
                      <InlineBuilderTab
                        site={selectedSite}
                        viewport={builderViewport}
                        onViewportChange={setBuilderViewport}
                        onRegisterControls={setBuilderControls}
                        onOpenBlocks={() => setStudioSection('blocks')}
                        onRuntimeChange={updateSiteRuntimeLocal}
                      />
                    ) : null}

                    {siteTab === 'style' && selectedSite ? (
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
                    ) : null}

                    {siteTab === 'domains' && selectedSite ? (
                      <AdminDomainControlPlane
                        key={selectedSite.slug}
                        slug={selectedSite.slug}
                        siteName={selectedSite.name}
                        embedded
                      />
                    ) : null}

                    {siteTab === 'database' && selectedSite ? (
                      <AdminDatabaseInspector
                        key={selectedSite.slug}
                        site={{ id: selectedSite.id, slug: selectedSite.slug, name: selectedSite.name }}
                        embedded
                      />
                    ) : null}

                    {siteTab === 'settings' && selectedSite ? (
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

                          <AdminSiteCapabilities slug={selectedSite.slug} />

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

                        {/* Right: Secrets */}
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
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Docked Chat Drawer while editing */}
                  {chatDrawerOpen && siteTab !== 'chat' && selectedSite ? (
                    <aside className="bc-surface flex h-[480px] w-full shrink-0 flex-col rounded-2xl p-4 xl:h-[calc(100dvh-16rem)] xl:w-80">
                      <div className="mb-2 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)]">
                          <MessageCircle className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                          <span>Client Chat</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setChatDrawerOpen(false)}
                          className="cursor-pointer rounded-md p-1 text-[var(--ink-subtle)] hover:bg-[var(--bg)] hover:text-[var(--ink)]"
                          title="Close chat drawer"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <ChatThread
                        key={`drawer:${selectedSite.slug}:${selectedOrder?.id || ''}`}
                        siteSlug={selectedSite.slug}
                        orderId={selectedOrder?.id}
                        viewer="admin"
                        className="flex-1"
                        onActivity={() => refreshFleet(true)}
                      />
                    </aside>
                  ) : null}
                </div>
              </>
            ) : (
              <div className="bc-surface rounded-2xl p-12 text-center">
                <Server className="mx-auto h-8 w-8 text-[var(--accent-text)]" />
                <p className="mt-3 text-sm font-semibold text-[var(--ink)]">No sites yet</p>
                <p className="mt-1 text-xs text-[var(--ink-muted)]">
                  Click <strong>New</strong> in the sidebar to create your first site.
                </p>
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* SECTION: BLOCK LIBRARY */}
      {studioSection === 'blocks' ? (
        <AdminBlockLibrary
          embedded
          sites={sites.map((s) => ({ slug: s.slug, name: s.name }))}
          onOpenBuilder={(slug) => jumpToSiteTab(slug, 'builder')}
        />
      ) : null}

      {/* SECTION: GLOBAL SETTINGS */}
      {studioSection === 'global_settings' ? (
        <AdminGlobalSettings onFleetRefresh={() => refreshFleet(false)} />
      ) : null}

      {/* SECTION: BUSINESS EMAIL FLEET */}
      {studioSection === 'email' ? <AdminEmailFleetTab /> : null}
    </div>
  );
}
