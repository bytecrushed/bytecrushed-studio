import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Edit3,
  ShoppingBag,
  Smartphone,
  Users
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { PortalAppShowcase } from '@/components/PortalAppShowcase';

export const metadata: Metadata = {
  title: 'bytecrushed workspace',
  description:
    'Update your website wording, swap photos, manage zero-commission shop orders, and approve bookings anytime inside bytecrushed workspace — with iOS & Android apps coming soon.'
};

const WORKSPACE_HIGHLIGHTS = [
  {
    icon: Edit3,
    title: 'Edit wording & photos anytime',
    body: 'Update opening hours, tweak service prices, or upload new photos from your desk or phone — changes go live in seconds without emailing a developer.'
  },
  {
    icon: ShoppingBag,
    title: 'Run your online shop smoothly',
    body: 'Add new products, track stock, mark orders as dispatched, and create discount codes — while keeping 100% of your sales with zero platform commission.'
  },
  {
    icon: CalendarClock,
    title: 'Confirm bookings & enquiries',
    body: 'Read new quote requests, approve customer appointments, and check event attendee lists all from one calm inbox.'
  },
  {
    icon: Users,
    title: 'Invite your team safely',
    body: 'Give staff access to just the areas they need — such as orders, bookings, or blog posts — while keeping billing and ownership locked to you.'
  },
  {
    icon: BellRing,
    title: 'Instant customer alerts',
    body: 'Know straight away when a new enquiry, booking request, or online order arrives so you can reply while customers are ready.'
  },
  {
    icon: Smartphone,
    title: 'iOS & Android apps coming soon',
    body: 'Use bytecrushed workspace in any browser today — and get automatic access to our upcoming App Store and Google Play apps at no extra cost.'
  }
];

export default function WorkspacePage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero */}
        <section className="w-full px-6 pb-14 pt-16 sm:px-10 sm:pb-20 sm:pt-24 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">Included with every website</p>
            <h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
              Meet <span className="text-[var(--accent-text)]">bytecrushed workspace</span> &amp;
              companion apps.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              Most agencies hand you a website and vanish — or charge £60 every time you want to
              change a photo. Every bytecrushed website includes your own simple workspace so you
              stay in control day to day.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Website Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/sign-in" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                Sign In to Workspace
              </Link>
            </div>
          </div>
        </section>

        {/* Interactive Showcase */}
        <section className="w-full bg-[var(--surface-elevated)]/65 py-16 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <PortalAppShowcase />
          </div>
        </section>

        {/* Everyday Owner Workflows */}
        <section className="w-full py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">Built for real business owners</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                Everything you need to run your site, nothing you don&apos;t.
              </h2>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {WORKSPACE_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="bc-surface rounded-3xl p-8">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="bc-surface-cobalt mt-14 flex flex-col items-start justify-between gap-6 rounded-3xl p-8 sm:flex-row sm:items-center sm:p-10">
              <div className="max-w-2xl">
                <h3 className="font-display text-2xl text-white sm:text-3xl">
                  Ready to get your own website &amp; workspace?
                </h3>
                <p className="mt-2 text-sm text-white/85">
                  Configure your pages and optional add-ons in 2 minutes and see your exact upfront
                  price straight away.
                </p>
              </div>
              <Link href="/start" className="bc-btn-inverted shrink-0">
                Start My Specification
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
