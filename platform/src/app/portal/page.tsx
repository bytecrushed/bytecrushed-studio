import Link from 'next/link';
import { ArrowRight, Globe, Shield, Sparkles } from 'lucide-react';
import { listUserSites, requireUser } from '@/lib/guards';
import { TwoFactorSetupCard } from '@/components/TwoFactorSetupCard';

export default async function PortalHomePage() {
  const user = await requireUser('/sign-in?next=/portal');
  const assignedSites = listUserSites(user.id, user.role === 'super_admin');

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--border)] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono-label text-[11px] uppercase tracking-[0.14em] text-[var(--accent)]">
            Welcome Back
          </p>
          <h1 className="font-display mt-1 text-4xl text-[var(--ink)]">{user.name}</h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Manage your hosted ByteCrushed websites, team permissions, and account security.
          </p>
        </div>
        <Link href="/start" className="bc-btn-outline shrink-0">
          Start Another Website
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--ink)]">
              Your Websites ({assignedSites.length})
            </h2>
            <span className="font-mono-label text-[11px] text-[var(--ink-subtle)]">
              BYTECRUSHED HOSTED PORTAL
            </span>
          </div>

          {assignedSites.length === 0 ? (
            <div className="bc-surface rounded-xl p-8 text-center">
              <Globe className="mx-auto h-7 w-7 text-[var(--ink-subtle)]" />
              <h3 className="mt-4 text-base font-semibold text-[var(--ink)]">
                No websites linked to this account yet
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-muted)]">
                Once ByteCrushed finishes your staging site, open your 1-click Claim link to
                connect it here — or book a Starter build directly.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                <Link href="/start" className="bc-btn-primary">
                  Start a Website
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid gap-4">
              {assignedSites.map((site) => (
                <div key={site.id} className="bc-surface rounded-xl p-6">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg font-semibold text-[var(--ink)]">{site.name}</h3>
                        <span className="font-mono-label rounded bg-white/5 px-2 py-0.5 text-[10px] uppercase tracking-[0.1em] text-[var(--accent)]">
                          {site.status}
                        </span>
                      </div>
                      <p className="font-mono-label mt-1 text-xs text-[var(--ink-subtle)]">
                        /{site.slug} · {site.planTier} plan · role: {site.membershipRole}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-xs text-[var(--ink-muted)]">
                      <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Portal Workspaces Ready in Phase 3
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[var(--border)] pt-4">
                    {site.permissions.map((perm) => (
                      <span
                        key={perm}
                        className="font-mono-label rounded border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 text-[11px] text-[var(--ink-muted)]"
                      >
                        {perm === '*' ? 'all-modules' : perm}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4 lg:col-span-4">
          <TwoFactorSetupCard alreadyEnabled={user.twoFactorEnabled} />
          <div className="bc-surface rounded-xl p-6">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
              <Shield className="h-4 w-4 text-[var(--accent)]" />
              <span className="font-mono-label uppercase tracking-[0.12em]">Account Summary</span>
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
                <dt className="text-[var(--ink-subtle)]">Account Tier</dt>
                <dd className="font-mono-label uppercase text-[var(--accent)]">{user.role}</dd>
              </div>
            </dl>
          </div>
        </aside>
      </div>
    </div>
  );
}
