import Link from 'next/link';
import {
  ArrowRight,
  Check,
  HeartHandshake,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { PortalAppShowcase } from '@/components/PortalAppShowcase';
import { ADDON_MODULES, BASE_BUILD_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

const SHOWCASE_ITEMS = [
  {
    name: 'Alder & Bean',
    sector: 'Specialty Coffee Roastery · Yorkshire',
    tag: 'Online Shop & Customer Accounts',
    image: '/showcase/alder-and-bean.jpg',
    summary:
      'A warm online shop where customers order freshly roasted beans for UK delivery or local collection — and the team manages stock and dispatch straight from bytecrushed workspace.'
  },
  {
    name: 'Mercer & Hart',
    sector: 'Hair & Design Studio · Bath',
    tag: 'Portfolio & Online Bookings',
    image: '/showcase/mercer-and-hart.jpg',
    summary:
      'Calm, magazine-style photography paired with effortless online appointment requests. New gallery photos and seasonal prices go live in seconds.'
  },
  {
    name: 'Northgate Timber',
    sector: 'Bespoke Kitchens & Joinery · North Yorkshire',
    tag: 'Essential Website & Quote Requests',
    image: '/showcase/northgate-timber.jpg',
    summary:
      'A sharp showcase of completed kitchens and staircases that turns local visitors into qualified quote enquiries without needing an agency to maintain it.'
  }
];

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Pick your features & style in 2 minutes',
    body: 'Choose your business type, toggle any extra features like an online shop or booking calendar, and see your exact price upfront.'
  },
  {
    step: '02',
    title: 'We design it & send your private preview',
    body: 'We build your tailored website and email you a private preview link so you can check every page on your phone and request tweaks before launch.'
  },
  {
    step: '03',
    title: 'Go live & run everything from your workspace',
    body: 'Once you approve, we handle the launch for you. Update wording, swap photos, and manage orders or bookings anytime from bytecrushed workspace.'
  }
];

const REASSURANCES = [
  {
    icon: Smartphone,
    title: 'Edit from your phone or laptop',
    body: 'Change prices, swap photos, or check enquiries in seconds inside bytecrushed workspace — dedicated iOS & Android apps coming soon.'
  },
  {
    icon: ShieldCheck,
    title: 'Approve before going live',
    body: 'Nothing goes public until you have seen your private preview link and told us you love how it looks.'
  },
  {
    icon: Store,
    title: 'Keep 100% of every sale',
    body: 'Add an online shop with zero sales commissions. Payments go straight into your own bank account.'
  },
  {
    icon: HeartHandshake,
    title: 'No lock-in — you own your site',
    body: 'Stay on our simple monthly care plan for hosting, updates, and bytecrushed workspace — or take your website with you anytime.'
  }
];

export default function HomePage() {
  const essentialDueToday = BASE_BUILD_GBP + BASE_MONTHLY_GBP;

  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero — Centered Editorial Focus on Full-Width Canvas */}
        <section className="w-full px-6 pb-20 pt-16 sm:px-10 sm:pb-28 sm:pt-24 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">UK website &amp; online shop studio</p>
            <h1 className="font-display mt-5 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
              A website you&apos;re proud of, managed in{' '}
              <span className="text-[var(--accent-text)]">seconds</span>.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              We design and launch a custom website for your business from{' '}
              <strong className="font-semibold text-[var(--ink)]">{`£${BASE_BUILD_GBP}`}</strong> —
              complete with{' '}
              <strong className="font-semibold text-[var(--ink)]">bytecrushed workspace</strong> so
              you can update text, add photos, and track orders or bookings without ever chasing a
              developer.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/#portal" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                Explore bytecrushed workspace
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {`From £${BASE_BUILD_GBP} build + £${BASE_MONTHLY_GBP}/mo care`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Preview &amp; approve before launch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Zero commission on shop sales
              </span>
            </div>
          </div>
        </section>

        {/* Centerpiece: Full-Width bytecrushed workspace & Mobile Companion Apps */}
        <section id="portal" className="w-full bg-[var(--surface-elevated)]/65 py-20 sm:py-28">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="mb-12 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-3xl">
                <p className="bc-eyebrow">Your secret weapon</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Meet bytecrushed workspace &amp; companion apps.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                Most agencies hand you a website and vanish — or charge £60 every time you want to
                change a photo. Every bytecrushed site includes your own calm workspace for web and
                mobile.
              </p>
            </div>

            <PortalAppShowcase />
          </div>
        </section>

        {/* Reassurance Pillars — Full Width */}
        <section className="w-full py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {REASSURANCES.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="bc-surface rounded-3xl p-7">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-base font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Selected Client Work — Full Width Alternating Showcases */}
        <section id="work" className="w-full bg-[var(--surface-elevated)]/50 py-20 sm:py-28">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">Client work</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Tailored to your business — never cookie-cutter.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                Whether you run a local trade, a neighbourhood bakery, a salon, or an online shop,
                we shape every page around your customers.
              </p>
            </div>

            <div className="mt-12 grid gap-8">
              {SHOWCASE_ITEMS.map((item, idx) => (
                <article
                  key={item.name}
                  className="bc-surface group grid overflow-hidden rounded-3xl lg:grid-cols-12"
                >
                  <div
                    className={`overflow-hidden bg-[var(--surface-elevated)] lg:col-span-7 ${
                      idx % 2 === 1 ? 'lg:order-2' : ''
                    }`}
                  >
                    <img
                      src={item.image}
                      alt={`${item.name} — ${item.sector}`}
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.02]"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-8 sm:p-11 lg:col-span-5">
                    <div>
                      <p className="text-xs font-medium text-[var(--ink-subtle)]">{item.sector}</p>
                      <h3 className="font-display mt-2 text-3xl tracking-[-0.02em] text-[var(--ink)] sm:text-4xl">
                        {item.name}
                      </h3>
                      <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                        {item.summary}
                      </p>
                    </div>
                    <div className="mt-10 flex items-center justify-between pt-4">
                      <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-text)]">
                        {item.tag}
                      </span>
                      <Link
                        href="/start"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:text-[var(--accent-text)]"
                      >
                        Build similar
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Simple 3-Step Process — Full Width */}
        <section id="how-it-works" className="w-full py-20 sm:py-28">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">How it works</p>
                <h2 className="font-display mt-3 max-w-3xl text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  From idea to live website in days — without the stress.
                </h2>
              </div>
              <Link href="/start" className="bc-btn-outline shrink-0">
                Start Your Specification
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-12 grid gap-6 md:grid-cols-3">
              {JOURNEY_STEPS.map((item) => (
                <div key={item.step} className="bc-surface rounded-3xl p-8">
                  <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-xs font-semibold text-[var(--accent-text)]">
                    {item.step}
                  </span>
                  <h3 className="mt-5 text-xl font-semibold tracking-[-0.015em] text-[var(--ink)]">
                    {item.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Locked-In Modular Pricing — Full Width */}
        <section id="pricing" className="w-full bg-[var(--surface-elevated)]/55 py-20 sm:py-28">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="max-w-3xl">
              <p className="bc-eyebrow">Simple, honest pricing</p>
              <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                Start with Essential, add only the features you need.
              </h2>
              <p className="mt-3 text-base text-[var(--ink-muted)]">
                Every website includes hosting, security, daily backups, and bytecrushed workspace.
                Month 1 care is billed alongside your build so there are no surprise invoices after
                launch.
              </p>
            </div>

            <div className="mt-12 grid gap-6 lg:grid-cols-12">
              {/* Essential Card */}
              <div className="bc-surface flex flex-col justify-between rounded-3xl p-8 sm:p-10 lg:col-span-5">
                <div>
                  <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-3.5 py-1 text-xs font-semibold text-[var(--accent-text)]">
                    Essential Website
                  </span>

                  <div className="mt-6 flex items-baseline gap-2">
                    <span className="font-display text-5xl tracking-[-0.03em] text-[var(--ink)] tabular-nums sm:text-6xl">
                      {`£${BASE_BUILD_GBP}`}
                    </span>
                    <span className="text-sm text-[var(--ink-muted)]">one-off build</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[var(--accent-text)]">
                    {`+ £${BASE_MONTHLY_GBP}/month care & workspace`}
                  </p>
                  <p className="mt-1 text-xs text-[var(--ink-subtle)]">
                    {`£${essentialDueToday} today (build + Month 1), then £${BASE_MONTHLY_GBP}/mo`}
                  </p>

                  <p className="mt-5 text-sm leading-relaxed text-[var(--ink-muted)]">
                    Everything a local business, trade, or studio needs to look credible, capture
                    enquiries, and update content effortlessly.
                  </p>

                  <ul className="mt-6 space-y-3 text-sm text-[var(--ink-muted)]">
                    {[
                      'Custom Home, About, Services & Contact pages',
                      'Photo gallery, customer reviews & FAQ sections',
                      'bytecrushed workspace + mobile apps (coming soon)',
                      'Private preview link to approve before launch',
                      'Managed UK hosting, security & UK privacy pages'
                    ].map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <Link href="/start" className="bc-btn-primary w-full">
                    Order Essential Website
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>

              {/* Professional Modular Card — Signature Electric Cobalt */}
              <div className="bc-surface-cobalt flex flex-col justify-between rounded-3xl p-8 sm:p-10 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                      <Sparkles className="h-3.5 w-3.5" />
                      Professional · Pick Your Features
                    </span>
                    <span className="text-xs font-medium text-[#cfc5ff]">
                      Zero sales commissions
                    </span>
                  </div>

                  <div className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-display text-5xl tracking-[-0.03em] text-white tabular-nums sm:text-6xl">
                      £{BASE_BUILD_GBP}
                    </span>
                    <span className="text-sm text-white/80">
                      base build + £{BASE_MONTHLY_GBP}/mo + only the modules you choose
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-white/85">
                    Build your exact setup in our interactive quote builder — add an online shop,
                    appointment booking, events, blog, careers, or ask for a bespoke custom feature.
                  </p>

                  <div className="mt-7 grid gap-3 sm:grid-cols-2">
                    {ADDON_MODULES.map((mod) => (
                      <div
                        key={mod.id}
                        className="flex items-center justify-between gap-3 rounded-2xl bg-white/10 px-4 py-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">
                            {mod.shortName}
                          </p>
                          <p className="truncate text-[11px] text-white/75">{mod.tagline}</p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className="text-xs font-semibold text-white">+£{mod.buildGbp}</p>
                          <p className="text-[11px] text-[#cfc5ff]">+£{mod.monthlyGbp}/mo</p>
                        </div>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/15 px-4 py-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">Custom Requests</p>
                        <p className="truncate text-[11px] text-white/75">
                          Need something bespoke?
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-[#cfc5ff]">
                        Quoted individually
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-9 flex flex-wrap items-center justify-between gap-4 pt-4">
                  <p className="text-xs text-white/80">
                    See your exact live total in under 2 minutes — no obligation.
                  </p>
                  <Link href="/start?plan=professional" className="bc-btn-inverted">
                    Open Interactive Quote Builder
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>

            {/* Ownership Reassurance Strip */}
            <div className="bc-surface mt-6 flex flex-col items-start justify-between gap-4 rounded-3xl p-7 sm:flex-row sm:items-center">
              <div>
                <h3 className="text-base font-semibold text-[var(--ink)]">
                  No lock-in — you always own your website.
                </h3>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Stay with us for stress-free hosting and bytecrushed workspace, or purchase your
                  full website outright anytime and take it wherever you like.
                </p>
              </div>
              <Link href="/start" className="bc-btn-outline shrink-0">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* Closing CTA Band — Centered Copy on Full-Width Canvas */}
        <section className="w-full py-24 sm:py-28">
          <div className="mx-auto max-w-4xl px-6 text-center sm:px-10">
            <p className="bc-eyebrow justify-center">Ready when you are</p>
            <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
              Tell us what your business needs and see your price straight away.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-[var(--ink-muted)]">
              Walk through our simple 5-step specification builder. No technical knowledge needed —
              just plain English.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-8 !py-4">
                Start My Website Specification
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/sign-in" className="bc-btn-outline !px-7 !py-4">
                Open bytecrushed workspace
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
