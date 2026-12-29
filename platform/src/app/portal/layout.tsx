import Link from 'next/link';
import { Lock } from 'lucide-react';
import { requireUser } from '@/lib/guards';
import { PortalProviders } from '@/components/PortalProviders';
import { SignOutButton } from '@/components/SignOutButton';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser('/sign-in?next=/portal');

  return (
    <PortalProviders>
      <div className="min-h-screen flex flex-col">
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
            <div className="flex items-center gap-3">
              <Link href="/portal" className="flex items-center gap-2 text-sm font-semibold tracking-tight">
                <span className="inline-block h-2.5 w-2.5 rounded-[2px] bg-[var(--accent)]" aria-hidden="true" />
                <span>bytecrushed studios</span>
              </Link>
              <span className="font-mono-label rounded border border-[var(--border-strong)] px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-[var(--ink-muted)]">
                Client Portal
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="hidden text-xs text-[var(--ink-muted)] sm:inline">{user.email}</span>
              {user.role === 'super_admin' ? (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border-strong)] px-2.5 py-1.5 text-xs font-medium text-[var(--accent)] hover:bg-white/5"
                >
                  <Lock className="h-3.5 w-3.5" />
                  Admin
                </Link>
              ) : null}
              <SignOutButton />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8">{children}</main>
      </div>
    </PortalProviders>
  );
}
