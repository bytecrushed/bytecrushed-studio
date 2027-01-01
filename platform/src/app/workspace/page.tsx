import Link from 'next/link';
import { ArrowRight, Clock, Globe, Plus, Shield, Smartphone } from 'lucide-react';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { checkSuperAdminAccess, listUserSites, requireUser } from '@/lib/guards';
import { checkPortalSiteAccess } from '@/lib/site-access';
import { loadPortalSiteOverview, serializeClientOrders, type ClientOrderSummary } from '@/lib/portal-overview';
import { PortalWorkspace } from '@/components/portal/PortalWorkspace';
import { StudioView } from './StudioView';
import { ChatThread } from '@/components/ChatThread';
import { OrderChatToggle } from '@/components/OrderChatToggle';
import { BrandWatermark } from '@/components/BrandMark';
import { TwoFactorSetupCard } from '@/components/TwoFactorSetupCard';

export const dynamic = 'force-dynamic';

export default async function PortalHomePage({
  searchParams
}: {
  searchParams: Promise<{ view?: string; order?: string }>;
}) {
  const user = await requireUser('/sign-in?next=/workspace');
  const { view, order } = await searchParams;

  if (user.role === 'super_admin') {
    const guard = await checkSuperAdminAccess();
    if (guard.reason === 'two-factor-required') redirect('/admin/security-setup');
    if (guard.ok && view !== 'mine' && view !== 'account') {
      return (
        <div>
          <h1 className="sr-only">bytecrushed studios Admin</h1>
          <StudioView />
        </div>
      );
    }
  }

  const userOrders = serializeClientOrders(user.id, user.email);
  const assignedSites = listUserSites(user.id, false);

  if (assignedSites.length > 0) {
    const lastSite = (await cookies()).get('workspace-site')?.value;
    const site = assignedSites.find((item) => item.slug === lastSite) ?? assignedSites[0];

    if (view === 'account') {
      const access = await checkPortalSiteAccess(site.slug);
      if (access.ok) {
        return (
          <PortalWorkspace
            key={`account:${access.site.slug}`}
            slug={access.site.slug}
            sites={assignedSites.map(({ slug: siteSlug, name }) => ({ slug: siteSlug, name }))}
            initialOverview={loadPortalSiteOverview(access)}
            orders={userOrders}
            accountUser={{
              name: access.user.name,
              email: access.user.email,
              emailVerified: Boolean(access.user.emailVerified),
              role: access.user.role,
              twoFactorEnabled: Boolean(access.user.twoFactorEnabled)
            }}
            initialTab="account"
            initialOrderId={order || null}
          />
        );
      }
    } else {
      redirect(`/workspace/${encodeURIComponent(site.slug)}`);
    }
  }

  return <OwnerHome user={user} userOrders={userOrders} hasSites={assignedSites.length > 0} />;
}

function OwnerHome({
  user,
  userOrders,
  hasSites
}: {
  user: Awaited<ReturnType<typeof requireUser>>;
  userOrders: ClientOrderSummary[];
  hasSites: boolean;
}) {
  const pendingOrders = userOrders.filter((o) => !o.isShared && o.paymentStatus !== 'cancelled');
  const primaryPending = pendingOrders[0] || null;

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="bc-eyebrow">Welcome back</p>
          <h1 className="font-display mt-2 text-4xl text-[var(--ink)]">{user.name}</h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Track your website orders, chat with the studio, and manage your account.
          </p>
        </div>
        <Link href="/workspace/new" className="bc-btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          Order a New Website
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {!hasSites && userOrders.length === 0 ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Your Website
                </h2>
                <span className="text-xs text-[var(--ink-subtle)]">
                  bytecrushed workspace
                </span>
              </div>

              <div className="bc-surface rounded-2xl p-10 text-center">
                <Globe className="mx-auto h-8 w-8 text-[var(--accent-text)]" />
                <h3 className="mt-4 text-lg font-semibold text-[var(--ink)]">
                  No websites linked to your account yet
                </h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-muted)]">
                  Start your website specification right here inside bytecrushed workspace — as soon
                  as you complete checkout, your site links straight to your account automatically.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <Link href="/workspace/new" className="bc-btn-primary">
                    Build Your Website Quote
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          ) : null}

          {/* Chat-first active build for clients with 0 live sites yet */}
          {!hasSites && primaryPending ? (
            <div className="bc-surface flex h-[460px] flex-col gap-3 rounded-2xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-2xl text-[var(--ink)]">
                      {primaryPending.businessName}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        primaryPending.paymentStatus === 'paid'
                          ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                          : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                      }`}
                    >
                      {primaryPending.paymentStatus === 'paid'
                        ? 'In studio design · Preview coming soon'
                        : primaryPending.paymentStatus === 'pending_quote'
                          ? 'Quote in review'
                          : 'Slot reserved'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--ink-muted)]">
                    £{primaryPending.buildPriceGbp} build + £{primaryPending.monthlyPriceGbp}/mo
                    {primaryPending.selectedModules.length > 0
                      ? ` · Add-ons: ${primaryPending.selectedModules.join(', ')}`
                      : ' · Bytecrushed Website'}
                  </p>
                </div>
              </div>

              <ChatThread
                orderId={primaryPending.id}
                viewer="client"
                emptyHint={`Chat with the bytecrushed team about ${primaryPending.businessName}.`}
                className="flex-1"
              />
            </div>
          ) : null}

          {/* All Website Orders & Specifications */}
          {userOrders.length > (!hasSites && primaryPending ? 1 : 0) ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[var(--accent-text)]" />
                <h2 className="text-base font-semibold text-[var(--ink)]">
                  Your Website Orders &amp; Specifications ({userOrders.length})
                </h2>
              </div>

              <div className="grid gap-3">
                {userOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="bc-surface flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-[var(--ink)]">
                          {ord.businessName}
                        </h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            ord.paymentStatus === 'paid'
                              ? 'bg-[var(--accent-soft)] text-[var(--success)]'
                              : 'bg-[var(--surface-elevated)] text-[var(--ink-muted)]'
                          }`}
                        >
                          {ord.paymentStatus === 'paid'
                            ? 'Paid'
                            : ord.paymentStatus === 'pending_quote'
                              ? 'Custom Quote Requested'
                              : 'Reserved'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-muted)]">
                        £{ord.buildPriceGbp} build + £{ord.monthlyPriceGbp}/mo
                        {ord.selectedModules.length > 0
                          ? ` · Add-ons: ${ord.selectedModules.join(', ')}`
                          : ' · Bytecrushed Website'}
                      </p>
                    </div>

                    {ord.isShared && ord.publicSiteSlug ? (
                      <Link
                        href={`/workspace/${ord.publicSiteSlug}`}
                        className="bc-btn-outline !px-3.5 !py-2 !text-xs"
                      >
                        Manage Site
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <span className="rounded-full bg-[var(--surface-elevated)] px-3 py-1 text-xs font-medium text-[var(--ink-muted)]">
                        {ord.paymentStatus === 'paid'
                          ? 'In studio design · Preview coming soon'
                          : ord.paymentStatus === 'pending_quote'
                            ? 'Quote in review'
                            : 'Slot reserved'}
                      </span>
                    )}
                    <OrderChatToggle orderId={ord.id} />
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        <aside className="space-y-5 lg:col-span-4">
          <div className="bc-surface-cobalt relative overflow-hidden rounded-2xl p-6">
            <BrandWatermark size={180} inverted className="absolute -bottom-10 -right-10" />
            <div className="relative z-10">
              <div className="flex items-center gap-2 text-xs font-semibold text-white/85">
                <Smartphone className="h-4 w-4" />
                <span>bytecrushed Mobile Apps</span>
              </div>
              <h3 className="font-display mt-2 text-xl text-white">
                iOS &amp; Android apps coming soon
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-white/80">
                Manage your site from your phone browser right now — native App Store &amp; Google
                Play apps are on the way and included free in your plan.
              </p>
            </div>
          </div>

          <TwoFactorSetupCard alreadyEnabled={user.twoFactorEnabled} />

          <div className="bc-surface rounded-2xl p-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Shield className="h-4 w-4 text-[var(--accent-text)]" />
              <span>Account Summary</span>
            </div>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--ink-subtle)]">Email</dt>
                <dd className="text-[var(--ink)]">{user.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-subtle)]">Verified</dt>
                <dd className="text-[var(--ink)]">{user.emailVerified ? 'Yes' : 'Pending'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--ink-subtle)]">Role</dt>
                <dd className="font-semibold text-[var(--accent-text)]">{user.role}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
