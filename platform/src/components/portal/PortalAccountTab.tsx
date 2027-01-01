'use client';

import Link from 'next/link';
import { ArrowRight, Clock, MessageCircle, Plus, Shield } from 'lucide-react';
import { TwoFactorSetupCard } from '@/components/TwoFactorSetupCard';
import { OrderChatToggle } from '@/components/OrderChatToggle';
import type { AccountUserSummary, ClientOrderSummary } from '@/lib/portal-overview';

export function PortalAccountTab({
  orders,
  accountUser,
  onSelectPendingOrder
}: {
  orders: ClientOrderSummary[];
  accountUser: AccountUserSummary | null;
  onSelectPendingOrder: (orderId: string) => void;
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left: Website Orders & Specifications */}
      <div className="space-y-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-[var(--accent-text)]" />
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Website Orders &amp; Specifications ({orders.length})
            </h2>
          </div>
          <Link href="/workspace/new" className="bc-btn-outline !px-3 !py-1.5 !text-xs">
            <Plus className="h-3.5 w-3.5" />
            New Website
          </Link>
        </div>

        {orders.length === 0 ? (
          <div className="bc-surface rounded-xl p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink)]">No website orders recorded yet</p>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Start a new website specification anytime — it links directly to your workspace.
            </p>
            <Link href="/workspace/new" className="bc-btn-primary mt-4 inline-flex !px-4 !py-2 !text-xs">
              Order a New Website
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((ord) => (
              <div
                key={ord.id}
                className="bc-surface flex flex-col gap-3 rounded-xl p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-[var(--ink)]">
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
                  {!ord.isShared ? (
                    <p className="mt-1 text-[11px] text-[var(--ink-subtle)]">
                      {ord.paymentStatus === 'paid'
                        ? 'In studio design · Preview coming soon'
                        : ord.paymentStatus === 'pending_quote'
                          ? 'Quote in review'
                          : 'Slot reserved'}
                    </p>
                  ) : null}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {ord.isShared && ord.publicSiteSlug ? (
                    <Link
                      href={`/workspace/${encodeURIComponent(ord.publicSiteSlug)}`}
                      className="bc-btn-outline !px-3 !py-1.5 !text-xs"
                    >
                      Manage Site
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelectPendingOrder(ord.id)}
                      className="bc-btn-primary !px-3 !py-1.5 !text-xs"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Open &amp; Chat
                    </button>
                  )}
                  <OrderChatToggle orderId={ord.id} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Right: Account Summary & 2FA */}
      <div className="space-y-4 lg:col-span-5">
        {accountUser ? (
          <>
            <div className="bc-surface rounded-xl p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
                <Shield className="h-4 w-4 text-[var(--accent-text)]" />
                <span>Account Summary</span>
              </div>
              <dl className="mt-4 space-y-2.5 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-subtle)]">Email</dt>
                  <dd className="truncate text-[var(--ink)]">{accountUser.email}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-subtle)]">Verified</dt>
                  <dd className="text-[var(--ink)]">{accountUser.emailVerified ? 'Yes' : 'Pending'}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-[var(--ink-subtle)]">Role</dt>
                  <dd className="font-semibold text-[var(--accent-text)]">{accountUser.role}</dd>
                </div>
              </dl>
            </div>

            <TwoFactorSetupCard alreadyEnabled={accountUser.twoFactorEnabled} />
          </>
        ) : null}
      </div>
    </div>
  );
}
