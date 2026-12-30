'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/hosting', label: 'Hosting & Care' },
  { href: '/workspace', label: 'Workspace' },
  { href: '/work', label: 'Client Work' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/about', label: 'About' }
];

export function HeaderNav({ isSignedIn }: { isSignedIn: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <nav
        className="hidden items-center gap-6 text-sm font-medium text-[var(--ink-muted)] md:flex"
        aria-label="Main navigation"
      >
        {NAV_LINKS.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`transition-colors hover:text-[var(--accent-text)] ${
                active ? 'text-[var(--accent-text)] font-semibold' : ''
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--ink)] md:hidden"
        aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileOpen}
      >
        {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
      </button>

      {mobileOpen ? (
        <div className="fixed inset-x-0 top-16 z-50 bg-[var(--surface)] px-6 pb-6 pt-4 shadow-xl md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <div className="mt-3 flex flex-col gap-2 pt-3">
              {isSignedIn ? (
                <Link
                  href="/portal"
                  onClick={() => setMobileOpen(false)}
                  className="bc-btn-primary w-full"
                >
                  Open Workspace
                </Link>
              ) : (
                <>
                  <Link
                    href="/start"
                    onClick={() => setMobileOpen(false)}
                    className="bc-btn-primary w-full"
                  >
                    Build Your Quote
                  </Link>
                  <Link
                    href="/sign-in"
                    onClick={() => setMobileOpen(false)}
                    className="bc-btn-outline w-full"
                  >
                    Sign In
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
