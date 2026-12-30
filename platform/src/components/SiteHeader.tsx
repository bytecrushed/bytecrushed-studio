import Link from 'next/link';
import { ArrowUpRight, Lock, LogIn, Sparkles } from 'lucide-react';
import { getServerAuthContext } from '@/lib/guards';
import { BrandLockup } from '@/components/BrandMark';
import { HeaderNav } from '@/components/HeaderNav';

export async function SiteHeader() {
  const { user } = await getServerAuthContext();

  return (
    <header className="sticky top-0 z-40 w-full bg-[var(--header-bg)] backdrop-blur-xl">
      <div className="relative flex h-16 w-full items-center justify-between gap-4 px-6 sm:px-10 lg:px-16">
        <BrandLockup href="/" />

        <HeaderNav isSignedIn={Boolean(user)} />

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <Link href="/workspace" className="bc-btn-primary !px-4 !py-2 !text-xs">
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
    </header>
  );
}
