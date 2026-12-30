import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { MaintenanceScreen } from '@/components/MaintenanceScreen';
import { PublicAnnouncementBar } from '@/components/PublicAnnouncementBar';
import { getPublicWebsiteConfig } from '@/lib/platform-settings';
import {
  HoverLift,
  Reveal,
  StaggerGrid,
  StaggerItem
} from '@/components/motion/MotionPrimitives';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Client Work',
  description:
    'Explore custom websites and zero-commission online shops designed, hosted, and looked after by bytecrushed studios for UK small businesses.'
};

const CASE_STUDIES = [
  {
    name: 'Alder & Bean',
    sector: 'Specialty Coffee Roastery · Yorkshire',
    tag: 'Online Shop & Customer Accounts',
    image: '/showcase/alder-and-bean.jpg',
    summary:
      'A warm online shop where customers order freshly roasted beans for UK delivery or local collection — and the team manages stock, seasonal blends, and dispatch straight from bytecrushed workspace.',
    highlights: [
      'Zero-commission UK shop checkout & delivery rules',
      'Customer accounts with saved order history',
      'Live product & stock updates inside bytecrushed workspace'
    ]
  },
  {
    name: 'Mercer & Hart',
    sector: 'Hair & Design Studio · Bath',
    tag: 'Portfolio & Online Bookings',
    image: '/showcase/mercer-and-hart.jpg',
    summary:
      'Calm, magazine-style photography paired with effortless online appointment requests. New gallery photos, seasonal menus, and stylists go live in seconds without chasing an agency.',
    highlights: [
      'Service menu with clear durations and prices',
      'Online booking requests straight into bytecrushed workspace',
      'Fast-loading full-bleed photo gallery'
    ]
  },
  {
    name: 'Northgate Timber',
    sector: 'Bespoke Kitchens & Joinery · North Yorkshire',
    tag: 'Essential Website & Quote Requests',
    image: '/showcase/northgate-timber.jpg',
    summary:
      'A sharp showcase of completed kitchens and staircases that turns local visitors into qualified quote enquiries while keeping ongoing hosting, security, and updates effortless.',
    highlights: [
      'Completed project showcases with before-and-after photography',
      'Instant quote enquiry alerts straight to the studio team',
      'Managed UK hosting & automatic daily backups'
    ]
  }
];

const SECTORS = [
  {
    title: 'Trades & Local Services',
    body: 'Builders, joiners, electricians, plumbers, and landscapers looking to win better local enquiries.'
  },
  {
    title: 'Independent Shops & Makers',
    body: 'Roasteries, boutiques, farm shops, and studios selling online with zero commission fees.'
  },
  {
    title: 'Salons, Clinics & Wellness',
    body: 'Barbers, salons, therapists, and studios taking service bookings directly on their own site.'
  },
  {
    title: 'Cafés, Hospitality & Venues',
    body: 'Bakeries, restaurants, workshops, and venues sharing menus, stories, and live event seats.'
  }
];

export default function WorkPage() {
  const siteConfig = getPublicWebsiteConfig();
  if (siteConfig.maintenanceMode) {
    return (
      <MaintenanceScreen
        message={siteConfig.maintenanceMessage}
        contactEmail={siteConfig.contactEmail}
      />
    );
  }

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
        {/* Hero */}
        <section className="w-full px-6 pb-16 pt-16 sm:px-10 sm:pb-20 sm:pt-24 lg:px-16">
          <StaggerGrid immediate stagger={0.075} className="mx-auto max-w-4xl text-center">
            <StaggerItem y={12}>
              <p className="bc-eyebrow justify-center">Client work</p>
            </StaggerItem>
            <StaggerItem y={18}>
              <h1 className="font-display mt-4 text-5xl leading-[1.05] tracking-[-0.03em] text-[var(--ink)] sm:text-6xl">
                Tailored to your business —{' '}
                <span className="text-[var(--accent-text)]">never cookie-cutter</span>.
              </h1>
            </StaggerItem>
            <StaggerItem y={14}>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-[var(--ink-muted)] sm:text-lg">
                Every website we design is shaped around your customers, photography, and goals —
                backed by fast managed hosting and bytecrushed workspace.
              </p>
            </StaggerItem>
          </StaggerGrid>
        </section>

        {/* Full Editorial Showcases */}
        <section className="w-full bg-[var(--surface-elevated)]/55 py-16 sm:py-24">
          <div className="w-full space-y-10 px-6 sm:px-10 lg:px-16">
            {CASE_STUDIES.map((item, idx) => (
              <Reveal key={item.name} delay={idx * 0.04}>
                <HoverLift y={-3}>
                  <article className="bc-surface group grid overflow-hidden rounded-3xl lg:grid-cols-12">
                    <div
                      className={`overflow-hidden bg-[var(--surface-elevated)] lg:col-span-7 ${
                        idx % 2 === 1 ? 'lg:order-2' : ''
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={`${item.name} — ${item.sector}`}
                        className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-col justify-between p-8 sm:p-11 lg:col-span-5">
                      <div>
                        <p className="text-xs font-medium text-[var(--ink-subtle)]">
                          {item.sector}
                        </p>
                        <h2 className="font-display mt-2 text-3xl tracking-[-0.02em] text-[var(--ink)] sm:text-4xl">
                          {item.name}
                        </h2>
                        <p className="mt-4 text-sm leading-relaxed text-[var(--ink-muted)] sm:text-base">
                          {item.summary}
                        </p>
                        <ul className="mt-6 space-y-2.5 text-sm text-[var(--ink-muted)]">
                          {item.highlights.map((bullet) => (
                            <li key={bullet} className="flex items-start gap-2.5">
                              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                              <span>{bullet}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-10 flex flex-wrap items-center justify-between gap-3 pt-4">
                        <span className="inline-flex rounded-full bg-[var(--accent-soft)] px-3.5 py-1.5 text-xs font-semibold text-[var(--accent-text)]">
                          {item.tag}
                        </span>
                        <Link
                          href="/start"
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:text-[var(--accent-text)]"
                        >
                          Build something similar
                          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                        </Link>
                      </div>
                    </div>
                  </article>
                </HoverLift>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Industries */}
        <section className="w-full py-20 sm:py-24">
          <div className="w-full px-6 sm:px-10 lg:px-16">
            <Reveal className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="bc-eyebrow">Who we build for</p>
                <h2 className="font-display mt-3 text-4xl tracking-[-0.025em] text-[var(--ink)]">
                  Designed for real local &amp; independent businesses.
                </h2>
              </div>
              <Link href="/start" className="bc-btn-primary shrink-0">
                Start Your Specification
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Reveal>

            <StaggerGrid className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {SECTORS.map((sec) => (
                <StaggerItem key={sec.title} className="h-full">
                  <div className="bc-surface h-full rounded-3xl p-7">
                    <h3 className="text-base font-semibold text-[var(--ink)]">{sec.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--ink-muted)]">
                      {sec.body}
                    </p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerGrid>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
