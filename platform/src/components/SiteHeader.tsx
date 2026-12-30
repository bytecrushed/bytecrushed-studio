import Link from 'next/link';
import { ArrowUpRight, Lock, LogIn, Sparkles } from 'lucide-react';
import { getServerAuthContext } from '@/lib/guards';
import { BrandLockup } from '@/components/BrandMark';
import { HeaderNav } from '@/components/HeaderNav';

export async function SiteHeader() {
  const { user } = await getServerAuthContext();

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--header-bg)] backdrop-blur-xl">
      <div className="flex h-16 w-full items-center justify-between gap-4 px-6 sm:px-10 lg:px-16">
        <BrandLockup href="/" />

        <div className="flex items-center gap-6">
          <HeaderNav isSignedIn={Boolean(user)} />

          <div className="hidden items-center gap-3 sm:flex">
            {user ? (
              <>
                {user.role === 'super_admin' ? (
                  <Link
                    href="/admin"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-soft)] px-3 py-1.5 text-xs font-medium text-[var(--accent-text)] transition-colors hover:bg-[var(--accent-soft-hover)]"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Admin Studio
                  </Link>
                ) : null}
                <Link href="/portal" className="bc-btn-primary !px-4 !py-2 !text-xs">
                  Workspace
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[var(--accent-text)]"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Sign in</span>
                </Link>
                <Link href="/start" className="bc-btn-primary !px-4 !py-2 !text-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                  Build Your Quote
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
