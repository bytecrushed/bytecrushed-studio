'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { Briefcase, CreditCard, Home, Menu, Sparkles, X } from 'lucide-react';
import { BC_EASE, BC_SPRING } from '@/components/motion/MotionPrimitives';

const NAV_LINKS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/work', label: 'Work', icon: Briefcase },
  { href: '/pricing', label: 'Pricing', icon: CreditCard }
];

export function HeaderNav({ isSignedIn }: { isSignedIn: boolean }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <>
      <nav
        className="hidden items-center gap-1 rounded-full bg-[var(--surface-elevated)]/80 p-1 text-sm font-medium text-[var(--ink-muted)] md:absolute md:left-1/2 md:flex md:-translate-x-1/2"
        aria-label="Main navigation"
      >
        {NAV_LINKS.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors hover:text-[var(--ink)] ${
                active ? 'text-[var(--accent-text)] font-semibold' : ''
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="bc-header-nav-pill"
                  transition={BC_SPRING}
                  className="absolute inset-0 rounded-full bg-[var(--surface)] shadow-sm"
                />
              ) : null}
              <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
              <span className="relative z-10">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        onClick={() => setMobileOpen((prev) => !prev)}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-elevated)] text-[var(--ink)] md:hidden"
        aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={mobileOpen}
      >
        <AnimatePresence mode="wait" initial={false}>
          {mobileOpen ? (
            <motion.span
              key="close"
              initial={{ opacity: 0, rotate: -45, scale: 0.8 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: 45, scale: 0.8 }}
              transition={{ duration: 0.16, ease: BC_EASE }}
            >
              <X className="h-4 w-4" />
            </motion.span>
          ) : (
            <motion.span
              key="menu"
              initial={{ opacity: 0, rotate: 45, scale: 0.8 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: -45, scale: 0.8 }}
              transition={{ duration: 0.16, ease: BC_EASE }}
            >
              <Menu className="h-4 w-4" />
            </motion.span>
          )}
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {mobileOpen ? (
          <motion.div
            key="mobile-drawer"
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: BC_EASE }}
            className="fixed inset-x-0 top-16 z-50 bg-[var(--surface)] px-6 pb-6 pt-4 shadow-xl md:hidden"
          >
            <div className="flex flex-col gap-1">
              {NAV_LINKS.map((item, idx) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <motion.div
                    key={item.href}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.04, ease: BC_EASE }}
                  >
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                        active
                          ? 'bg-[var(--accent-soft)] text-[var(--accent-text)] font-semibold'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--surface-elevated)] hover:text-[var(--ink)]'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  </motion.div>
                );
              })}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: 0.12, ease: BC_EASE }}
                className="mt-3 flex flex-col gap-2 pt-3"
              >
                {isSignedIn ? (
                  <Link
                    href="/workspace"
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
                      <Sparkles className="h-3.5 w-3.5" />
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
              </motion.div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
