'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  BookOpen,
  Calendar,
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
import { ExportsBackupsTab, PushAlertsCard, TeamPermissionsTab } from './TeamExportsTab';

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
  | 'exports';

export function PortalWorkspace({
  slug,
  initialOverview
}: {
  slug: string;
  initialOverview: any;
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
  const can = (perm: string) => isOwner || permissions.includes('*') || permissions.includes(perm);

  const navItems = useMemo(() => {
    const items: Array<{ id: TabId; label: string; icon: any; show: boolean }> = [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, show: true },
      { id: 'messages', label: 'Messages', icon: MessageCircle, show: true },
      { id: 'content', label: 'Page Content', icon: FileEdit, show: can('content') },
      { id: 'store', label: 'Store & Orders', icon: ShoppingBag, show: can('store') },
      { id: 'blog', label: 'Blog & Journal', icon: BookOpen, show: can('blog') },
      { id: 'bookings', label: 'Bookings', icon: Calendar, show: can('bookings') },
      { id: 'events-jobs', label: 'Events & Jobs', icon: Sparkles, show: can('events') || can('jobs') },
      { id: 'inbox', label: 'Inbox & List', icon: Inbox, show: can('contact') || can('newsletter') },
      { id: 'email', label: 'Business Email', icon: Mail, show: isOwner || can('email') },
      { id: 'webhooks', label: 'Webhooks & APIs', icon: Webhook, show: isOwner },
      { id: 'team', label: 'Team & Roles', icon: Users, show: isOwner || can('team') },
      { id: 'billing', label: 'Billing & Buyout', icon: CreditCard, show: isOwner },
      { id: 'exports', label: 'Exports & Backups', icon: Download, show: can('exports') || isOwner }
    ];
    return items.filter((i) => i.show);
  }, [isOwner, permissions]);

  const [activeTab, setActiveTab] = useState<TabId>(navItems[0]?.id || 'overview');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

  const commandItems: CommandItemSpec[] = useMemo(
    () => [
      ...navItems.map((item) => ({
        id: `nav-${item.id}`,
        label: `Go to ${item.label}`,
        group: 'Navigation',
        onSelect: () => setActiveTab(item.id)
      })),
      {
        id: 'open-media',
        label: 'Open Shared Media Library',
        group: 'Quick Actions',
        onSelect: () => setMediaOpen(true)
      }
    ],
    [navItems]
  );

  const counts = data?.counts || {};
  const chart = data?.chart || [];
  const site = data?.site || { name: slug, slug, status: 'active', planTier: 'essential' };

  return (
    <div className="space-y-6 pb-20 lg:pb-6">
      {/* Top Site Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs text-[var(--ink-subtle)]">
            <Link href="/workspace" className="hover:text-[var(--ink)]">
              All Websites
            </Link>
            <span>/</span>
            <span className="font-mono-label text-[var(--accent-text)]">/{site.slug}</span>
          </div>
          <h1 className="font-display mt-1 text-3xl text-[var(--ink)] sm:text-4xl">{site.name}</h1>
          <p className="font-mono-label mt-1 text-[11px] text-[var(--ink-subtle)]">
            {site.planTier} plan · {site.status} · role: {role}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMediaOpen(true)}
            className="bc-btn-outline !px-3 !py-1.5 !text-xs"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Media ({counts.mediaAssets || 0})
          </button>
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
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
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
        </nav>

        <div className="min-w-0 lg:col-span-9 xl:col-span-10">
          {activeTab === 'overview' ? (
            <div className="space-y-6">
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
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[10px] font-medium cursor-pointer ${
                active ? 'text-[var(--accent-text)]' : 'text-[var(--ink-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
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
