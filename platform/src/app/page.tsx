import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Clock,
  Globe,
  HardDriveDownload,
  Zap
} from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { BrandWatermark } from '@/components/BrandMark';
import { PortalAppShowcase } from '@/components/PortalAppShowcase';
import { MaintenanceScreen } from '@/components/MaintenanceScreen';
import { PublicAnnouncementBar } from '@/components/PublicAnnouncementBar';
import { TopographyBackground } from '@/components/animate-ui/backgrounds/topography';
import {
  HoverLift,
  Reveal,
  StaggerGrid,
  StaggerItem
} from '@/components/motion/MotionPrimitives';
import { getPublicWebsiteConfig } from '@/lib/platform-settings';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const siteConfig = getPublicWebsiteConfig();
  if (siteConfig.maintenanceMode) {
    return (
      <MaintenanceScreen
        message={siteConfig.maintenanceMessage}
        contactEmail={siteConfig.contactEmail}
      />
    );
  }

  const { baseBuildGbp: BASE_BUILD_GBP, baseMonthlyGbp: BASE_MONTHLY_GBP, baseBuyoutGbp: BASE_BUYOUT_GBP } =
    siteConfig.pricing;

  const HOSTING_POINTS = [
    {
      icon: Zap,
      title: 'Fast UK hosting',
      body: 'Always-on speed for every page, gallery, and online shop.'
    },
    {
      icon: Clock,
      title: 'Security & daily backups',
      body: 'Automatic padlock security and fresh daily snapshots.'
    },
    {
      icon: Globe,
      title: 'Domain & launch sorted',
      body: 'Clean domain setup and seamless switch-over to managed bytecrushed business email.'
    },
    {
      icon: HardDriveDownload,
      title: 'No lock-in',
      body: `Own your complete website outright anytime from £${BASE_BUYOUT_GBP}.`
    }
  ];

  return (
    <div className="min-h-screen w-full flex flex-col">
      {siteConfig.announcementEnabled && siteConfig.announcementText ? (
        <PublicAnnouncementBar
          text={siteConfig.announcementText}
          href={siteConfig.announcementHref}
        />
      ) : null}
      <SiteHeader />

      <main className="w-full flex-1">
        {/* Hero — Full Viewport Height with Monochrome Living Topography Background */}
        <section className="w-full">
          <TopographyBackground
            levels={14}
            speed={0.6}
            scale={1.15}
            peak={0.9}
            interactive
            className="flex min-h-[calc(100svh-4rem)] w-full flex-col justify-center px-6 py-16 text-[var(--ink-subtle)] sm:px-10 lg:px-16 [&>canvas]:opacity-[0.22] dark:[&>canvas]:opacity-[0.26]"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_50%_at_50%_50%,var(--bg)_0%,transparent_100%)] opacity-80"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[var(--bg)] to-transparent"
            />
            <BrandWatermark
              size={520}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-70"
            />

            <StaggerGrid
              immediate
              stagger={0.075}
              className="relative z-10 mx-auto max-w-4xl text-center"
            >
              <StaggerItem y={14}>
                <p className="bc-eyebrow justify-center">bytecrushed studios · UK websites, shops &amp; hosting</p>
              </StaggerItem>
              <StaggerItem y={20}>
                <h1 className="font-display mt-4 text-5xl leading-[1.03] tracking-[-0.03em] text-[var(--ink)] sm:text-7xl">
                  Websites designed, hosted, and{' '}
                  <span className="text-[var(--accent-text)]">looked after for you</span>.
                </h1>
              </StaggerItem>
              <StaggerItem y={16}>
                <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
                  {`Custom websites and zero-commission online shops from £${BASE_BUILD_GBP} — with managed UK hosting and bytecrushed workspace included.`}
                </p>
              </StaggerItem>

              <StaggerItem y={16}>
                <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                  <Link href="/start" className="bc-btn-primary !px-7 !py-3.5 !text-sm">
                    Build Your Instant Quote
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link href="/work" className="bc-btn-outline !px-7 !py-3.5 !text-sm">
                    View Client Work
                  </Link>
                </div>
              </StaggerItem>

              <StaggerItem y={12}>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-xs text-[var(--ink-muted)]">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    {`From £${BASE_BUILD_GBP} + £${BASE_MONTHLY_GBP}/mo`}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    Preview before launch
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    0% shop commission
                  </span>
                </div>
              </StaggerItem>
            </StaggerGrid>
          </TopographyBackground>
        </section>

        {/* Managed Hosting & Care — Compact 4-Card Row */}
        <section id="hosting" className="w-full bg-[var(--surface-elevated)]/60 py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <Reveal className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="bc-eyebrow">Managed UK hosting</p>
                <h2 className="font-display mt-2 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Hosting, security &amp; backups — handled.
                </h2>
              </div>
              <Link href="/pricing" className="bc-btn-outline shrink-0">
                See Care Plans
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>

            <StaggerGrid className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {HOSTING_POINTS.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerItem key={item.title} className="h-full">
                    <div className="bc-surface h-full rounded-3xl p-7">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <h3 className="mt-4 text-base font-semibold text-[var(--ink)]">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                        {item.body}
                      </p>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerGrid>
          </div>
        </section>

        {/* bytecrushed workspace — Visual Showcase */}
        <section id="workspace" className="w-full py-16 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <Reveal className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div>
                <p className="bc-eyebrow">bytecrushed workspace</p>
                <h2 className="font-display mt-2 text-3xl tracking-[-0.025em] text-[var(--ink)] sm:text-5xl">
                  Update your site in seconds.
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[var(--ink-muted)]">
                Edit text, swap photos, and manage shop orders or bookings anytime — with iOS &amp;
                Android apps coming soon.
              </p>
            </Reveal>

            <Reveal delay={0.08}>
              <PortalAppShowcase />
            </Reveal>
          </div>
        </section>

        {/* About + Explore Work / Pricing */}
        <section className="w-full bg-[var(--surface-elevated)]/55 py-16 sm:py-22">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <StaggerGrid className="grid gap-6 lg:grid-cols-12">
              <StaggerItem className="lg:col-span-5">
                <div className="bc-surface flex h-full flex-col justify-between rounded-3xl p-8 sm:p-10">
                  <div>
                    <p className="bc-eyebrow">About bytecrushed studios</p>
                    <h2 className="font-display mt-2 text-3xl tracking-[-0.025em] text-[var(--ink)]">
                      Built for independent UK businesses.
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                      We started bytecrushed studios as a calmer alternative to £3,000+ agencies and
                      weekend DIY builders — giving you tailored design, stress-free hosting, and
                      plain-English UK support at honest prices.
                    </p>
                  </div>
                  <div className="mt-8">
                    <Link href="/start" className="bc-btn-primary">
                      Start Your Specification
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </StaggerItem>

              <div className="grid gap-6 sm:grid-cols-2 lg:col-span-7">
                <StaggerItem className="h-full">
                  <HoverLift className="h-full">
                    <Link
                      href="/work"
                      className="bc-surface group flex h-full flex-col justify-between rounded-3xl p-7"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="bc-eyebrow">Portfolio</span>
                          <ArrowUpRight className="h-4 w-4 text-[var(--ink-subtle)] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--accent-text)]" />
                        </div>
                        <h3 className="font-display mt-3 text-2xl text-[var(--ink)]">
                          Client work
                        </h3>
                        <p className="mt-1.5 text-sm text-[var(--ink-muted)]">
                          Tailored websites and shops built for real UK businesses.
                        </p>
                        <div className="mt-5 grid grid-cols-3 gap-2">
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
                                className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.05]"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                      <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--accent-text)]">
                        Explore Work
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </HoverLift>
                </StaggerItem>

                <StaggerItem className="h-full">
                  <HoverLift className="h-full">
                    <Link
                      href="/pricing"
                      className="bc-surface-cobalt group relative flex h-full flex-col justify-between overflow-hidden rounded-3xl p-7"
                    >
                      <BrandWatermark
                        size={220}
                        inverted
                        className="absolute -bottom-12 -right-12"
                      />
                      <div className="relative z-10">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-white/80">
                            Transparent pricing
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-white/80 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </div>
                        <h3 className="font-display mt-3 text-3xl text-white">
                          {`£${BASE_BUILD_GBP} + £${BASE_MONTHLY_GBP}/mo`}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-white/85">
                          Start with Essential and only add extras like an online shop or booking
                          calendar when you need them.
                        </p>
                      </div>
                      <span className="relative z-10 mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-white">
                        Compare Plans
                        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                      </span>
                    </Link>
                  </HoverLift>
                </StaggerItem>
              </div>
            </StaggerGrid>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
