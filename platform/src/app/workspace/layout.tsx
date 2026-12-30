import Link from 'next/link';
import { BrandIcon, BrandLockup } from '@/components/BrandMark';
import { Lock, Plus } from 'lucide-react';
import { requireUser } from '@/lib/guards';
import { PortalProviders } from '@/components/PortalProviders';
import { SignOutButton } from '@/components/SignOutButton';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/sign-in?next=/workspace');

  return (
    <PortalProviders>
      <div className="min-h-screen w-full flex flex-col">
        <div aria-hidden="true" className="h-0.5 w-full bg-[var(--accent)]" />
        <header className="sticky top-0 z-40 w-full border-b border-[var(--border)] bg-[var(--header-bg)] backdrop-blur-xl">
          <div className="flex h-16 w-full items-center justify-between px-6 sm:px-10 lg:px-16">
            <div className="flex items-center gap-3">
              <BrandLockup href="/workspace" compact />
              <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-text)]">
                workspace
              </span>
            </div>

            <div className="flex items-center gap-3">
              <Link href="/workspace/new" className="hidden bc-btn-outline !px-3.5 !py-1.5 !text-xs sm:inline-flex">
                <Plus className="h-3.5 w-3.5" />
                New Website
              </Link>
              <span className="hidden text-xs text-[var(--ink-muted)] md:inline">{user.email}</span>
              {user.role === 'super_admin' ? (
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-medium text-white shadow-sm">
                  <Lock className="h-3 w-3" />
                  Staff
                </span>
              ) : null}
              <SignOutButton />
            </div>
          </div>
        </header>

        <main className="w-full flex-1 px-6 py-10 sm:px-10 lg:px-16">{children}</main>

        <footer className="mt-auto border-t border-[var(--border)] px-6 py-5 sm:px-10 lg:px-16">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-subtle)]">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--ink-muted)]">
              <BrandIcon size={14} />
              bytecrushed studios
            </span>
            <span>Hosted &amp; looked after in the UK · Plain-English support</span>
          </div>
        </footer>
      </div>
    </PortalProviders>
  );
}
