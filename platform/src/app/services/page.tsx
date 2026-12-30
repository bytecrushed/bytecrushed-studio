import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  Clock,
  Edit3,
  Globe,
  HardDriveDownload,
  HeartHandshake,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Users,
  Zap
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { PortalAppShowcase } from '@/components/PortalAppShowcase';
import { BASE_BUYOUT_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Services',
  description:
    'Custom UK website design, managed hosting, automatic daily backups, domain setup, and bytecrushed workspace — all handled together from £49/month.'
};

const HOSTING_PILLARS = [
  {
    icon: Zap,
    title: 'Fast loading for UK customers',
    body: 'Every website runs on fast, reliable servers so your pages, galleries, and online shop load smoothly on every device.'
  },
  {
    icon: Lock,
    title: 'Automatic security padlock',
    body: 'Your secure HTTPS padlock renews automatically and spam protection works quietly in the background — no warning screens or surprise bills.'
  },
  {
    icon: Clock,
    title: 'Automatic daily backups',
    body: 'Fresh daily snapshots of your entire website, pages, and photos keep your business safe and quick to restore anytime.'
  },
  {
    icon: Globe,
    title: 'Domain & launch handled for you',
    body: 'Bring an existing .co.uk or .com domain or register a new one — we handle the switch-over cleanly without interrupting your email.'
  },
  {
    icon: ShieldCheck,
    title: 'UK privacy & legal pages built in',
    body: 'Every site launches with clear UK privacy, terms, and cookie pages ready to go, plus built-in search-engine readiness.'
  },
  {
    icon: HardDriveDownload,
    title: 'No lock-in — full ownership anytime',
    body: `Stay on our simple monthly care plan as long as you like, or buy out your complete website from £${BASE_BUYOUT_GBP} and host it wherever you choose.`
  }
];

const WORKSPACE_HIGHLIGHTS = [
  {
    icon: Edit3,
    title: 'Edit wording & photos anytime',
    body: 'Update opening hours, tweak prices, or upload new photos in seconds without emailing a developer.'
  },
  {
    icon: ShoppingBag,
    title: 'Zero-commission online shop',
    body: 'Add products, manage stock, dispatch orders, and run discount codes while keeping 100% of every sale.'
  },
  {
    icon: CalendarClock,
    title: 'Bookings & customer enquiries',
    body: 'Read quote requests, confirm appointments, and check event sign-ups in one calm inbox.'
  },
  {
    icon: Users,
    title: 'Safe team access',
    body: 'Invite staff to manage orders, bookings, or blog posts while keeping billing and ownership locked to you.'
  },
  {
    icon: BellRing,
    title: 'Instant alerts',
    body: 'Know straight away when a new enquiry, booking request, or order arrives.'
  },
  {
    icon: Smartphone,
    title: 'iOS & Android apps coming soon',
    body: 'Use bytecrushed workspace in any browser today — upcoming App Store and Google Play apps are included free.'
  }
];

const HOSTING_FAQS = [
  {
    q: 'Do I have to arrange separate hosting or security certificates?',
    a: `No. Always-on UK hosting, security, daily backups, and bytecrushed workspace are all bundled into your simple monthly care plan (from £${BASE_MONTHLY_GBP}/month).`
  },
  {
    q: 'Can I keep my existing domain name and business email?',
    a: 'Yes. We connect your new bytecrushed website to your existing domain without touching or interrupting your business email.'
  },
  {
    q: 'What if I ever want to move my website elsewhere?',
    a: `You are never locked in. Complete a one-off buyout (from £${BASE_BUYOUT_GBP}) to receive your complete standalone website and photos, with a 14-day live handover window.`
  },
  {
    q: 'Can I add an online shop or booking calendar later?',
    a: 'Yes. Start with an Essential Website and switch on extra features whenever your business grows.'
  }
];

export default function ServicesPage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero */}
        <section className="w-full px-6 pb-14 pt-16 sm:px-10 sm:pb-20 sm:pt-24 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">Managed hosting &amp; bytecrushed workspace</p>
            <h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
              Reliable hosting behind the scenes.{' '}
              <span className="text-[var(--accent-text)]">Effortless control up front.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              Every bytecrushed website combines custom UK design, fast managed hosting with daily
              backups, and your own simple workspace — all in one predictable monthly care plan.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/pricing" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                Compare Plans &amp; Pricing
              </Link>
            </div>
          </div>
        </section>

        {/* Part 1: Managed UK Hosting & Care */}
        <section id="hosting" className="w-full bg-[var(--surface-elevated)]/60 py-18 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-3xl">
                <p className="bc-eyebrow">Managed UK hosting &amp; care</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Everything quietly looked after so you never have to worry.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                No juggling separate hosting accounts, broken updates, or confusing domain panels.
                We keep your site fast, secure, and backed up every single day.
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {HOSTING_PILLARS.map((item) => {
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

            {/* Zero Lock-In Strip */}
            <div className="bc-surface-cobalt mt-8 grid gap-8 rounded-3xl p-8 sm:p-11 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>Zero lock-in promise</span>
                </div>
                <h3 className="font-display mt-4 text-3xl tracking-[-0.025em] text-white sm:text-4xl">
                  Simple monthly care while you want it. Full ownership whenever you want it.
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-white/85 sm:text-base">
                  {`Most monthly website plans rent you a site you can never leave with. Stay on our stress-free care plan from £${BASE_MONTHLY_GBP}/month — or buy out your full website outright anytime from £${BASE_BUYOUT_GBP} with a 14-day live handover window.`}
                </p>
              </div>
              <div className="space-y-2.5 rounded-2xl bg-white/10 p-6 lg:col-span-5">
                {[
                  `From £${BASE_MONTHLY_GBP}/month all-inclusive hosting & care`,
                  'Automatic daily backups & security updates',
                  'Domain setup & seamless launch included',
                  'bytecrushed workspace included free',
                  `Full website buyout available from £${BASE_BUYOUT_GBP}`
                ].map((line) => (
                  <div key={line} className="flex items-start gap-2.5 text-sm text-white">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#cfc5ff]" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Part 2: bytecrushed workspace & Companion Apps */}
        <section id="workspace" className="w-full py-18 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-3xl">
                <p className="bc-eyebrow">Included with every website</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Meet bytecrushed workspace &amp; mobile companion apps.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                Stop paying £60 every time you want to swap a photo or change opening hours. Run
                your entire website calmly from web or mobile.
              </p>
            </div>

            <PortalAppShowcase />

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {WORKSPACE_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="bc-surface rounded-3xl p-7">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-4 text-base font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Common Questions */}
        <section className="w-full bg-[var(--surface-elevated)]/50 py-18 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">Common questions</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)]">
                Hosting, domains &amp; workspace in plain English.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {HOSTING_FAQS.map((faq) => (
                <div key={faq.q} className="bc-surface rounded-3xl p-8">
                  <h3 className="text-base font-semibold text-[var(--ink)]">{faq.q}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">{faq.a}</p>
                </div>
              ))}
            </div>

            <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[var(--surface)] p-8">
              <div>
                <h3 className="text-lg font-semibold text-[var(--ink)]">
                  Ready to see your tailored website quote?
                </h3>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Pick your style and features in under 2 minutes — zero obligation.
                </p>
              </div>
              <Link href="/start" className="bc-btn-primary shrink-0">
                Start Your Specification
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
