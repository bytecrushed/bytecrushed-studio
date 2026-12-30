import Link from 'next/link';
import {
  ArrowRight,
  Check,
  LayoutDashboard,
  Palette,
  Server,
  ShieldCheck,
  Sparkles,
  Store
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BASE_BUILD_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

const STUDIO_PILLARS = [
  {
    icon: Palette,
    eyebrow: 'Design & build',
    title: 'Custom websites & online shops',
    body: 'Tailored around your business, brand, and local customers — from a sharp service website to a zero-commission online shop or booking calendar.',
    href: '/work',
    cta: 'See client work'
  },
  {
    icon: Server,
    eyebrow: 'Managed hosting',
    title: 'Fast UK hosting, security & daily backups',
    body: 'We handle your domain switch-over, automatic security padlock, speed, and daily backups quietly behind the scenes so your site stays online without effort.',
    href: '/hosting',
    cta: 'Explore hosting & care'
  },
  {
    icon: LayoutDashboard,
    eyebrow: 'Everyday control',
    title: 'bytecrushed workspace & mobile apps',
    body: 'Update wording, swap photos, check enquiries, and manage shop orders anytime in seconds — with dedicated iOS & Android apps coming soon.',
    href: '/workspace',
    cta: 'Tour bytecrushed workspace'
  }
];

const FEATURED_WORK = [
  {
    name: 'Alder & Bean',
    sector: 'Coffee Roastery · Yorkshire',
    tag: 'Online Shop',
    image: '/showcase/alder-and-bean.jpg'
  },
  {
    name: 'Mercer & Hart',
    sector: 'Hair & Design Studio · Bath',
    tag: 'Online Bookings',
    image: '/showcase/mercer-and-hart.jpg'
  },
  {
    name: 'Northgate Timber',
    sector: 'Bespoke Joinery · North Yorkshire',
    tag: 'Essential Website',
    image: '/showcase/northgate-timber.jpg'
  }
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Pick your features & style in 2 minutes',
    body: 'Choose your business type, toggle extras like an online shop or bookings, and see your exact upfront price straight away.'
  },
  {
    step: '02',
    title: 'Review your private preview before launch',
    body: 'We build your tailored website and email you a private preview link so you can check every page and request tweaks before launch.'
  },
  {
    step: '03',
    title: 'We launch, host & look after it for you',
    body: 'Once you approve, we connect your domain, handle ongoing hosting and backups, and hand you bytecrushed workspace for effortless edits.'
  }
];

export default function HomePage() {
  const essentialDueToday = BASE_BUILD_GBP + BASE_MONTHLY_GBP;

  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero — Balanced Studio Proposition */}
        <section className="w-full px-6 pb-20 pt-16 sm:px-10 sm:pb-24 sm:pt-24 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">
              UK website design, online shops &amp; managed hosting
            </p>
            <h1 className="font-display mt-5 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
              Websites designed, hosted, and{' '}
              <span className="text-[var(--accent-text)]">looked after for you</span>.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              bytecrushed studios builds custom websites and zero-commission online shops for UK
              businesses from{' '}
              <strong className="font-semibold text-[var(--ink)]">{`£${BASE_BUILD_GBP}`}</strong> —
              backed by fast managed hosting, daily backups, and{' '}
              <strong className="font-semibold text-[var(--ink)]">bytecrushed workspace</strong> so
              you can update your site anytime.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/work" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                See Client Work
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {`From £${BASE_BUILD_GBP} build + £${BASE_MONTHLY_GBP}/mo hosting & care`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Preview &amp; approve before going live
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                No lock-in — full ownership anytime
              </span>
            </div>
          </div>
        </section>

        {/* Three Core Studio Pillars (Routes to Dedicated Pages) */}
        <section className="w-full bg-[var(--surface-elevated)]/65 py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="bc-eyebrow">Everything in one place</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Design, hosting, and everyday control — handled together.
                </h2>
              </div>
              <Link href="/about" className="bc-btn-outline shrink-0">
                About bytecrushed studios
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {STUDIO_PILLARS.map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="bc-surface flex flex-col justify-between rounded-3xl p-8"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="text-xs font-medium text-[var(--ink-subtle)]">
                          {pillar.eyebrow}
                        </span>
                      </div>
                      <h3 className="font-display mt-5 text-2xl tracking-[-0.02em] text-[var(--ink)]">
                        {pillar.title}
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
                        {pillar.body}
                      </p>
                    </div>

                    <div className="mt-7">
                      <Link
                        href={pillar.href}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-text)] transition-colors hover:underline"
                      >
                        {pillar.cta}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Compact Featured Work Strip */}
        <section className="w-full py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">Recent client work</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)]">
                  Tailored websites for real UK businesses.
                </h2>
              </div>
              <Link href="/work" className="bc-btn-outline shrink-0">
                View All Client Work
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {FEATURED_WORK.map((item) => (
                <Link
                  key={item.name}
                  href="/work"
                  className="bc-surface group flex flex-col overflow-hidden rounded-3xl transition-transform duration-300 hover:-translate-y-0.5"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden bg-[var(--surface-elevated)]">
                    <img
                      src={item.image}
                      alt={`${item.name} — ${item.sector}`}
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 p-6">
                    <div>
                      <h3 className="font-display text-xl text-[var(--ink)]">{item.name}</h3>
                      <p className="mt-0.5 text-xs text-[var(--ink-muted)]">{item.sector}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent-text)]">
                      {item.tag}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Simple 3-Step Journey */}
        <section className="w-full bg-[var(--surface-elevated)]/50 py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">How it works</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)]">
                From idea to live website in days — without the stress.
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {JOURNEY_STEPS.map((item) => (
                <div key={item.step} className="bc-surface rounded-3xl p-8">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-text)]">
                    {item.step}
                  </span>
                  <h3 className="mt-5 text-lg font-semibold tracking-[-0.015em] text-[var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Compact Pricing & Closing CTA Band */}
        <section className="w-full py-16 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="bc-surface-cobalt grid gap-10 rounded-3xl p-8 sm:p-12 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-7">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Honest, fixed UK pricing</span>
                </div>
                <h2 className="font-display mt-4 text-3xl tracking-[-0.025em] text-white sm:text-5xl">
                  {`Websites from £${BASE_BUILD_GBP} + £${BASE_MONTHLY_GBP}/mo all-inclusive.`}
                </h2>
                <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                  {`Start with an Essential Website (£${essentialDueToday} today including Month 1 hosting, backups & bytecrushed workspace) or add an online shop, bookings, events, or blog whenever you need them.`}
                </p>

                <div className="mt-6 flex flex-wrap gap-5 text-xs text-white/85">
                  <span className="inline-flex items-center gap-1.5">
                    <Store className="h-4 w-4 text-[#cfc5ff]" />
                    Zero shop commission
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-[#cfc5ff]" />
                    Hosting, security &amp; daily backups included
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-3 lg:col-span-5 lg:items-end">
                <Link href="/start" className="bc-btn-inverted w-full sm:w-auto">
                  Start Your 2-Minute Quote
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/15 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-white/25 sm:w-auto"
                >
                  Compare Plans &amp; Add-Ons
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
