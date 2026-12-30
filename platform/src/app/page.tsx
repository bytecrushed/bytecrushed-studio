import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BellRing,
  Briefcase,
  CalendarClock,
  Check,
  Clock,
  CreditCard,
  Edit3,
  Globe,
  HardDriveDownload,
  HeartHandshake,
  Lock,
  MessageSquareHeart,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Users,
  Zap
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { PortalAppShowcase } from '@/components/PortalAppShowcase';
import { BASE_BUILD_GBP, BASE_BUYOUT_GBP, BASE_MONTHLY_GBP } from '@/lib/pricing';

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

const STUDIO_PROMISES = [
  {
    icon: Sparkles,
    title: 'Genuinely tailored design',
    body: 'Shaped around your business, photography, and local customers — never a cookie-cutter template.'
  },
  {
    icon: MessageSquareHeart,
    title: 'Plain English from day one',
    body: 'Clear upfront pricing, direct UK support, and zero confusing technical jargon.'
  },
  {
    icon: ShieldCheck,
    title: 'Preview before going live',
    body: 'Review every page on a private preview link and request tweaks before anything goes public.'
  },
  {
    icon: HeartHandshake,
    title: 'No lock-in — you own your site',
    body: 'Stay on our stress-free monthly care plan, or buy out your full website outright anytime.'
  }
];

export default function HomePage() {
  return (
    <div className="min-h-screen w-full flex flex-col">
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero — Full Viewport Height */}
        <section className="flex min-h-[calc(100svh-4rem)] w-full flex-col justify-center px-6 py-16 sm:px-10 lg:px-16">
          <div className="mx-auto max-w-4xl text-center">
            <p className="bc-eyebrow justify-center">
              Independent UK website, online shop &amp; hosting studio
            </p>
            <h1 className="font-display mt-4 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
              Websites designed, hosted, and{' '}
              <span className="text-[var(--accent-text)]">looked after for you</span>.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
              bytecrushed studios builds custom websites and zero-commission online shops for UK
              businesses — backed by fast managed hosting, daily backups, and{' '}
              <strong className="font-semibold text-[var(--ink)]">bytecrushed workspace</strong>.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                Build Your Instant Quote
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/work" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                View Client Work
              </Link>
            </div>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-xs text-[var(--ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                {`From £${BASE_BUILD_GBP} build + £${BASE_MONTHLY_GBP}/mo all-inclusive`}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Private preview before launch
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                Zero commission on shop sales
              </span>
            </div>
          </div>
        </section>

        {/* Managed UK Hosting & Care */}
        <section id="hosting" className="w-full bg-[var(--surface-elevated)]/60 py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-3xl">
                <p className="bc-eyebrow">Managed UK hosting &amp; care</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Reliable hosting quietly handled behind the scenes.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                No juggling separate hosting accounts, broken updates, or confusing domain panels.
                We keep your site fast, secure, and backed up every single day.
              </p>
            </div>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {HOSTING_PILLARS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="bc-surface rounded-3xl p-7">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-5 text-lg font-semibold text-[var(--ink)]">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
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

        {/* bytecrushed workspace & Mobile Companion Apps */}
        <section id="workspace" className="w-full py-16 sm:py-24">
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

        {/* About bytecrushed studios + Links to Work & Pricing */}
        <section className="w-full bg-[var(--surface-elevated)]/55 py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="bc-surface rounded-3xl p-8 sm:p-11 lg:col-span-6">
                <p className="bc-eyebrow">About bytecrushed studios</p>
                <h2 className="font-display mt-3 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-4xl">
                  Built for UK businesses tired of overpriced agencies and stressful DIY tools.
                </h2>
                <div className="mt-4 space-y-3.5 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                  <p>
                    For years, small business owners were stuck choosing between £3,000+ agency
                    quotes (and paying extra every time a photo changed) or losing weekends fighting
                    clunky drag-and-drop builders.
                  </p>
                  <p>
                    We created bytecrushed studios as a calmer third path: custom UK design from{' '}
                    {`£${BASE_BUILD_GBP}`}, always-on managed hosting and daily backups from{' '}
                    {`£${BASE_MONTHLY_GBP}/month`}, and{' '}
                    <strong className="font-semibold text-[var(--ink)]">
                      bytecrushed workspace
                    </strong>{' '}
                    so everyday edits take seconds.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
                {STUDIO_PROMISES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.title} className="bc-surface rounded-3xl p-6">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-[var(--ink)]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                        {item.body}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Direct Links to Work & Pricing */}
            <div className="mt-8 grid gap-6 lg:grid-cols-2">
              <Link
                href="/work"
                className="bc-surface group flex flex-col justify-between rounded-3xl p-8 transition-all duration-300 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <Briefcase className="h-5 w-5" />
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-subtle)]">
                      Portfolio
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-text)]" />
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-2xl tracking-[-0.02em] text-[var(--ink)] transition-colors group-hover:text-[var(--accent-text)]">
                    Client work &amp; real UK examples
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                    See tailored websites and zero-commission online shops built for trades, coffee
                    roasteries, salons, and independent local studios.
                  </p>
                  <div className="mt-5 grid grid-cols-3 gap-2.5">
                    {[
                      { src: '/showcase/alder-and-bean.jpg', alt: 'Alder & Bean' },
                      { src: '/showcase/mercer-and-hart.jpg', alt: 'Mercer & Hart' },
                      { src: '/showcase/northgate-timber.jpg', alt: 'Northgate Timber' }
                    ].map((thumb) => (
                      <div
                        key={thumb.alt}
                        className="aspect-[16/10] overflow-hidden rounded-lg bg-[var(--surface-elevated)]"
                      >
                        <img
                          src={thumb.src}
                          alt={thumb.alt}
                          className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-text)]">
                  <span>View Client Work</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </Link>

              <Link
                href="/pricing"
                className="bc-surface group flex flex-col justify-between rounded-3xl p-8 transition-all duration-300 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                      <CreditCard className="h-5 w-5" />
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-subtle)]">
                      Transparent Plans
                      <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-text)]" />
                    </span>
                  </div>
                  <h3 className="font-display mt-5 text-2xl tracking-[-0.02em] text-[var(--ink)] transition-colors group-hover:text-[var(--accent-text)]">
                    {`Honest pricing from £${BASE_BUILD_GBP} + £${BASE_MONTHLY_GBP}/mo`}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                    Start with an Essential Website and add only the business features you need —
                    online shop, bookings, events, blog, or careers — with zero sales commission.
                  </p>
                </div>
                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-text)]">
                  <span>Compare Plans &amp; Add-Ons</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                </div>
              </Link>
            </div>

            {/* Closing CTA -> /start */}
            <Link
              href="/start"
              className="bc-surface-cobalt group mt-8 flex flex-col justify-between gap-6 rounded-3xl p-8 transition-transform duration-300 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-10"
            >
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  2-minute specification builder
                </span>
                <h3 className="font-display mt-3 text-3xl tracking-[-0.025em] text-white sm:text-4xl">
                  Tell us what your business needs and see your price straight away.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/85 sm:text-base">
                  No technical knowledge required — pick your style, toggle any add-ons, and see
                  your exact upfront build and monthly hosting total immediately.
                </p>
              </div>
              <span className="bc-btn-inverted shrink-0">
                Start Your Specification
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
