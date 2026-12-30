import Link from 'next/link';
import { ArrowRight, Clock, Globe, Plus, Shield, Smartphone } from 'lucide-react';
import { redirect } from 'next/navigation';
import { checkSuperAdminAccess, listUserSites, requireUser } from '@/lib/guards';
import { StudioView } from './StudioView';
import { syncGuestOrdersForUser } from '@/lib/orders';
import { OrderChatToggle } from '@/components/OrderChatToggle';
import { BrandWatermark } from '@/components/BrandMark';
import { TwoFactorSetupCard } from '@/components/TwoFactorSetupCard';

export const dynamic = 'force-dynamic';

export default async function PortalHomePage({
  searchParams
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const user = await requireUser('/sign-in?next=/workspace');
  const { view } = await searchParams;

  if (user.role === 'super_admin') {
    const guard = await checkSuperAdminAccess();
    if (guard.reason === 'two-factor-required') redirect('/admin/security-setup');
    if (guard.ok) {
      const mine = view === 'mine';
      return (
        <div className="space-y-6">
          <h1 className="sr-only">bytecrushed studios Admin</h1>
          <nav aria-label="Workspace view" className="flex items-center gap-1">
            {[
              { id: 'studio', label: 'Studio', href: '/workspace' },
              { id: 'mine', label: 'My websites', href: '/workspace?view=mine' }
            ].map((t) => {
              const active = (t.id === 'mine') === mine;
              return (
                <Link
                  key={t.id}
                  href={t.href}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold ${
                    active
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
          {mine ? <OwnerHome user={user} /> : <StudioView />}
        </div>
      );
    }
  }

  return <OwnerHome user={user} />;
}

function OwnerHome({ user }: { user: Awaited<ReturnType<typeof requireUser>> }) {
  const userOrders = syncGuestOrdersForUser(user.id, user.email);
  const assignedSites = listUserSites(user.id, false);

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="bc-eyebrow">Welcome back</p>
          <h1 className="font-display mt-2 text-4xl text-[var(--ink)]">{user.name}</h1>
          <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
            Manage your bytecrushed websites, track builds in progress, and order new sites anytime.
          </p>
        </div>
        <Link href="/workspace/new" className="bc-btn-primary shrink-0">
          <Plus className="h-4 w-4" />
          Order a New Website
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          {/* Active & Draft Websites */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[var(--ink)]">
                Your Websites ({assignedSites.length})
              </h2>
              <span className="text-xs text-[var(--ink-subtle)]">
                bytecrushed workspace
              </span>
            </div>

            {assignedSites.length === 0 ? (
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
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {assignedSites.map((site) => (
                  <div key={site.id} className="bc-surface flex flex-col justify-between rounded-2xl p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-semibold text-[var(--ink)]">{site.name}</h3>
                        <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                          {site.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-subtle)]">
                        {site.planTier} plan · {site.membershipRole}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {site.permissions.map((perm) => (
                          <span
                            key={perm}
                            className="rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]"
                          >
                            {perm === '*' ? 'Full access' : perm}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between gap-3">
                      <Link
                        href={`/preview/${site.slug}`}
                        className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--accent-text)]"
                      >
                        Preview site
                      </Link>
                      <Link href={`/workspace/${site.slug}`} className="bc-btn-primary !px-4 !py-2 !text-xs">
                        Open Workspace
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customer Orders & Specifications */}
          {userOrders.length > 0 ? (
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
                          : ' · Essential Website'}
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
