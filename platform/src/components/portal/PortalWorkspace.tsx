'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  Calendar,
  Clock,
  Command as CommandIcon,
  CreditCard,
  Download,
  FileEdit,
  Image as ImageIcon,
  Inbox,
  LayoutDashboard,
  Mail,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  User,
  Users,
  Webhook
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { ChatThread } from '@/components/ChatThread';
import type { AccountUserSummary, ClientOrderSummary } from '@/lib/portal-overview';
import { BillingBuyoutTab } from './BillingBuyoutTab';
import { CommandPalette, type CommandItemSpec } from './CommandPalette';
import { CommerceWorkspaceTab } from './CommerceWorkspaceTab';
import { ContentEditorTab } from './ContentEditorTab';
import { EmailWorkspaceTab } from './EmailWorkspaceTab';
import { IntegrationsWebhooksTab } from './IntegrationsWebhooksTab';
import { MediaPickerModal } from './MediaPickerModal';
import {
  BlogModuleTab,
  BookingsModuleTab,
  EventsJobsTab,
  InboxNewsletterTab
} from './OperationsTabs';
import { PortalAccountTab } from './PortalAccountTab';
import { ExportsBackupsTab, PushAlertsCard, TeamPermissionsTab } from './TeamExportsTab';
import { SiteSwitcher } from './SiteSwitcher';

type TabId =
  | 'overview'
  | 'messages'
  | 'content'
  | 'store'
  | 'blog'
  | 'bookings'
  | 'events-jobs'
  | 'inbox'
  | 'email'
  | 'webhooks'
  | 'team'
  | 'billing'
  | 'exports'
  | 'account';

export function PortalWorkspace({
  slug,
  sites,
  initialOverview,
  orders = [],
  accountUser = null,
  initialTab = 'overview',
  initialOrderId = null
}: {
  slug: string;
  sites: Array<{ slug: string; name: string }>;
  initialOverview: any;
  orders?: ClientOrderSummary[];
  accountUser?: AccountUserSummary | null;
  initialTab?: TabId;
  initialOrderId?: string | null;
}) {
  const { data, refetch } = useQuery({
    queryKey: ['portal-overview', slug],
    queryFn: async () => {
      const res = await fetch(`/api/portal/sites/${encodeURIComponent(slug)}/overview`);
      if (!res.ok) throw new Error('Could not load portal overview');
      return res.json();
    },
    initialData: initialOverview
  });

  const permissions: string[] = data?.access?.permissions || [];
  const role: string = data?.access?.role || 'staff';
  const isOwner = role === 'owner' || role === 'super_admin';
  // Older responses carry no capability list; treat everything as enabled then.
  const capabilities: string[] | null = data?.access?.capabilities ?? null;
  const enabled = (cap: string) => !capabilities || capabilities.includes(cap);
  const can = (perm: string) => enabled(perm) && (isOwner || permissions.includes('*') || permissions.includes(perm));

  const navItems = useMemo(() => {
    const items: Array<{ id: TabId; label: string; icon: any; show: boolean }> = [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, show: true },
      { id: 'messages', label: 'Messages', icon: MessageCircle, show: enabled('chat') },
      { id: 'content', label: 'Page Content', icon: FileEdit, show: can('content') },
      { id: 'store', label: 'Store & Orders', icon: ShoppingBag, show: can('store') },
      { id: 'blog', label: 'Blog & Journal', icon: BookOpen, show: can('blog') },
      { id: 'bookings', label: 'Bookings', icon: Calendar, show: can('bookings') },
      { id: 'events-jobs', label: 'Events & Jobs', icon: Sparkles, show: can('events') || can('jobs') },
      { id: 'inbox', label: 'Inbox & List', icon: Inbox, show: can('contact') || can('newsletter') },
      { id: 'email', label: 'Business Email', icon: Mail, show: can('email') },
      { id: 'webhooks', label: 'Webhooks & APIs', icon: Webhook, show: isOwner && data?.site?.projectKind !== 'custom' },
      { id: 'team', label: 'Team & Roles', icon: Users, show: can('team') },
      { id: 'billing', label: 'Billing & Buyout', icon: CreditCard, show: isOwner && enabled('billing') },
      { id: 'exports', label: 'Exports & Backups', icon: Download, show: can('exports') }
    ];
    return items.filter((i) => i.show);
  }, [isOwner, permissions, capabilities, data?.site?.projectKind]);

  const pendingOrders = useMemo(
    () => orders.filter((o) => !o.isShared && o.paymentStatus !== 'cancelled'),
    [orders]
  );

  const [activeTab, setActiveTab] = useState<TabId>(
    initialTab === 'account' || navItems.some((i) => i.id === initialTab)
      ? initialTab
      : navItems[0]?.id || 'overview'
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    initialOrderId && pendingOrders.some((o) => o.id === initialOrderId) ? initialOrderId : null
  );
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

  const activeOrder = useMemo(
    () => (selectedOrderId ? pendingOrders.find((o) => o.id === selectedOrderId) || null : null),
    [selectedOrderId, pendingOrders]
  );

  const commandItems: CommandItemSpec[] = useMemo(
    () => [
      ...navItems.map((item) => ({
        id: `nav-${item.id}`,
        label: `Go to ${item.label}`,
        group: 'Navigation',
        onSelect: () => {
          setSelectedOrderId(null);
          setActiveTab(item.id);
        }
      })),
      {
        id: 'nav-account',
        label: 'Go to Account & Orders',
        group: 'Navigation',
        onSelect: () => {
          setSelectedOrderId(null);
          setActiveTab('account');
        }
      },
      ...pendingOrders.map((ord) => ({
        id: `order-${ord.id}`,
        label: `Open build: ${ord.businessName}`,
        group: 'Builds in progress',
        onSelect: () => setSelectedOrderId(ord.id)
      })),
      {
        id: 'open-media',
        label: 'Open Shared Media Library',
        group: 'Quick Actions',
        onSelect: () => setMediaOpen(true)
      }
    ],
    [navItems, pendingOrders]
  );

  const counts = data?.counts || {};
  const chart = data?.chart || [];
  const site = data?.site || { name: slug, slug, status: 'active', planTier: 'essential' };

  return (
    <div className="space-y-6 pb-20 lg:pb-6">
      {/* Top Site Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <SiteSwitcher
            slug={slug}
            name={site.name}
            sites={sites}
            pendingOrders={pendingOrders}
            selectedOrderId={selectedOrderId}
            onSelectOrder={(id) => {
              setSelectedOrderId(id);
              if (!id && activeTab === 'account') setActiveTab('overview');
            }}
          />
          <h1 className="font-display mt-1 text-3xl text-[var(--ink)] sm:text-4xl">
            {activeOrder
              ? activeOrder.businessName
              : activeTab === 'account'
                ? 'Account & Orders'
                : site.name}
          </h1>
          <p className="font-mono-label mt-1 text-[11px] text-[var(--ink-subtle)]">
            {activeOrder
              ? `${activeOrder.planTier} plan · ${
                  activeOrder.paymentStatus === 'paid'
                    ? 'In studio design'
                    : activeOrder.paymentStatus === 'pending_quote'
                      ? 'Custom quote in review'
                      : 'Slot reserved'
                }`
              : activeTab === 'account'
                ? `${accountUser?.email || ''}${orders.length ? ` · ${orders.length} order(s)` : ''}`
                : `${site.projectKind === 'custom' ? 'Custom project' : 'Bytecrushed Website'} · ${site.status} · role: ${role}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {activeOrder ? (
            <button
              type="button"
              onClick={() => setSelectedOrderId(null)}
              className="bc-btn-outline !px-3 !py-1.5 !text-xs"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {site.name}
            </button>
          ) : (
            <>
              {site.projectKind === 'custom' && site.appUrl ? (
                <a href={site.appUrl} target="_blank" rel="noreferrer" className="bc-btn-outline !px-3 !py-1.5 !text-xs">
                  Open app
                </a>
              ) : (
                <Link href={`/preview/${encodeURIComponent(slug)}`} className="bc-btn-outline !px-3 !py-1.5 !text-xs">
                  Preview site
                </Link>
              )}
              <button
                type="button"
                onClick={() => setMediaOpen(true)}
                className="bc-btn-outline !px-3 !py-1.5 !text-xs"
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Media ({counts.mediaAssets || 0})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            className="bc-btn-outline !px-3 !py-1.5 !text-xs"
          >
            <CommandIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Quick Jump</span>
            <kbd className="font-mono-label ml-1 rounded border border-[var(--border)] px-1 text-[10px]">⌘K</kbd>
          </button>
        </div>
      </div>

      {/* Desktop Sidebar + Workspace */}
      <div className="grid gap-6 lg:grid-cols-12">
        <nav className="hidden space-y-1 lg:col-span-3 lg:block xl:col-span-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = !activeOrder && activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(null);
                  setActiveTab(item.id);
                }}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)]'
                    : 'text-[var(--ink-muted)] hover:bg-[var(--surface)]/50 hover:text-[var(--ink)]'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-[var(--accent-text)]' : 'text-[var(--ink-subtle)]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={() => {
                setSelectedOrderId(null);
                setActiveTab('account');
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                !activeOrder && activeTab === 'account'
                  ? 'border border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)]'
                  : 'text-[var(--ink-muted)] hover:bg-[var(--surface)]/50 hover:text-[var(--ink)]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <User
                  className={`h-4 w-4 ${
                    !activeOrder && activeTab === 'account'
                      ? 'text-[var(--accent-text)]'
                      : 'text-[var(--ink-subtle)]'
                  }`}
                />
                <span>Account</span>
              </span>
              {pendingOrders.length > 0 ? (
                <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-text)] tabular-nums">
                  {pendingOrders.length}
                </span>
              ) : null}
            </button>
          </div>
        </nav>

        <div className="min-w-0 lg:col-span-9 xl:col-span-10">
          {activeOrder ? (
            <div className="bc-surface flex h-[calc(100dvh-16rem)] min-h-[460px] flex-col gap-3 rounded-xl p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        activeOrder.paymentStatus === 'paid'
                          ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {activeOrder.paymentStatus === 'paid'
                        ? 'Paid · In studio design'
                        : activeOrder.paymentStatus === 'pending_quote'
                          ? 'Quote in review'
                          : 'Slot reserved'}
                    </span>
                    <span className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
                      £{activeOrder.buildPriceGbp} build + £{activeOrder.monthlyPriceGbp}/mo
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                    {activeOrder.selectedModules.length > 0
                      ? `Modules: ${activeOrder.selectedModules.join(', ')}`
                      : 'Essential Website'}
                    {activeOrder.domainPreference ? ` · Domain: ${activeOrder.domainPreference}` : ''}
                  </p>
                  {activeOrder.businessSummary ? (
                    <p className="mt-1 max-w-2xl text-xs text-[var(--ink-subtle)]">
                      {activeOrder.businessSummary}
                    </p>
                  ) : null}
                </div>
                <span className="text-[11px] text-[var(--ink-subtle)]">
                  Preview coming soon — chat with us below
                </span>
              </div>

              <ChatThread
                key={`pending-order:${activeOrder.id}`}
                orderId={activeOrder.id}
                viewer="client"
                emptyHint={`Chat with the bytecrushed team about ${activeOrder.businessName}.`}
                className="flex-1"
              />
            </div>
          ) : activeTab === 'account' ? (
            <PortalAccountTab
              orders={orders}
              accountUser={accountUser}
              onSelectPendingOrder={(id) => setSelectedOrderId(id)}
            />
          ) : activeTab === 'overview' ? (
            <div className="space-y-6">
              {pendingOrders.length > 0 ? (
                <div className="space-y-2">
                  {pendingOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="bc-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent)]/25 bg-[var(--accent-soft)]/50 px-4 py-3"
                    >
                      <div className="flex items-center gap-2.5 text-xs text-[var(--ink)]">
                        <Clock className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                        <span>
                          <strong>{ord.businessName}</strong> ·{' '}
                          {ord.paymentStatus === 'paid'
                            ? 'In studio design · Preview coming soon'
                            : ord.paymentStatus === 'pending_quote'
                              ? 'Custom quote in review'
                              : 'Slot reserved'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(ord.id)}
                        className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Open &amp; Chat
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Paid Revenue', value: `£${Number(counts.revenueGbp || 0).toFixed(2)}`, sub: `${counts.orders || 0} orders` },
                  { label: 'Appointments', value: String(counts.bookings || 0), sub: 'Customer bookings' },
                  { label: 'Enquiries', value: String(counts.enquiries || 0), sub: 'Contact inbox' },
                  { label: 'Subscribers', value: String(counts.subscribers || 0), sub: `${counts.blogPosts || 0} blog posts` }
                ].map((kpi) => (
                  <div key={kpi.label} className="bc-surface rounded-xl p-5">
                    <p className="font-mono-label text-[10px] text-[var(--ink-subtle)]">
                      {kpi.label}
                    </p>
                    <p className="font-display mt-2 text-3xl text-[var(--ink)]">{kpi.value}</p>
                    <p className="mt-1 text-xs text-[var(--ink-muted)]">{kpi.sub}</p>
                  </div>
                ))}
              </div>

              <div className="bc-surface rounded-xl p-5">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                    <BarChart3 className="h-4 w-4 text-[var(--accent-text)]" />
                    7-Day Activity (Orders, Bookings &amp; Enquiries)
                  </div>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,242,238,0.08)" />
                      <XAxis dataKey="day" stroke="#8e9099" fontSize={11} />
                      <YAxis allowDecimals={false} stroke="#8e9099" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          background: '#121418',
                          border: '1px solid rgba(244,242,238,0.14)',
                          borderRadius: '8px',
                          fontSize: '12px'
                        }}
                      />
                      <Bar dataKey="orders" name="Orders" fill="var(--accent-text)" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="bookings" name="Bookings" fill="#60a5fa" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="enquiries" name="Enquiries" fill="#34d399" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <PushAlertsCard slug={slug} />
            </div>
          ) : activeTab === 'messages' ? (
            <div className="bc-surface flex h-[calc(100dvh-16rem)] min-h-[420px] flex-col rounded-xl p-5">
              <h2 className="text-sm font-semibold text-[var(--ink)]">Chat with the bytecrushed team</h2>
              <p className="mb-2 text-xs text-[var(--ink-muted)]">
                Questions, feedback or changes — message us here and we&apos;ll reply as soon as we can.
              </p>
              <ChatThread siteSlug={slug} viewer="client" senderName={undefined} className="flex-1" />
            </div>
          ) : activeTab === 'content' ? (
            <ContentEditorTab slug={slug} initialState={data.state} onSaved={() => refetch()} />
          ) : activeTab === 'store' ? (
            <CommerceWorkspaceTab slug={slug} isOwner={isOwner} />
          ) : activeTab === 'blog' ? (
            <BlogModuleTab slug={slug} />
          ) : activeTab === 'bookings' ? (
            <BookingsModuleTab slug={slug} />
          ) : activeTab === 'events-jobs' ? (
            <EventsJobsTab slug={slug} canEvents={can('events')} canJobs={can('jobs')} />
          ) : activeTab === 'inbox' ? (
            <InboxNewsletterTab slug={slug} canContact={can('contact')} canNewsletter={can('newsletter')} />
          ) : activeTab === 'email' ? (
            <EmailWorkspaceTab slug={slug} isOwner={isOwner} />
          ) : activeTab === 'webhooks' ? (
            <IntegrationsWebhooksTab slug={slug} isOwner={isOwner} />
          ) : activeTab === 'team' ? (
            <TeamPermissionsTab slug={slug} isOwner={isOwner} />
          ) : activeTab === 'billing' ? (
            <BillingBuyoutTab slug={slug} isOwner={isOwner} />
          ) : (
            <ExportsBackupsTab slug={slug} backups={data?.backups || []} />
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation Bar (PWA-friendly thumb bar) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-[var(--border-strong)] bg-[var(--surface)]/95 px-2 py-2 backdrop-blur-md lg:hidden">
        {navItems.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = !activeOrder && activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedOrderId(null);
                setActiveTab(item.id);
              }}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setSelectedOrderId(null);
            setActiveTab('account');
          }}
          className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium cursor-pointer ${
            !activeOrder && activeTab === 'account' ? 'text-[var(--accent-text)]' : 'text-[var(--ink-muted)]'
          }`}
        >
          <User className="h-4 w-4" />
          <span className="truncate max-w-[64px]">Account</span>
        </button>
      </nav>

      <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} items={commandItems} />
      <MediaPickerModal
        slug={slug}
        open={mediaOpen}
        onClose={() => setMediaOpen(false)}
        onSelect={() => refetch()}
      />
    </div>
  );
}
