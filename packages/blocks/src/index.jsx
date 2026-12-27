'use client';

import React from 'react';
import {
  AboutBlock,
  AnnouncementBlock,
  CtaBlock,
  FaqBlock,
  FeaturesBlock,
  HeroBlock,
  LogoCloudBlock,
  NewsletterBlock,
  PricingBlock,
  ProcessBlock,
  StatsBlock,
  TeamBlock,
  TestimonialsBlock
} from './marketing.jsx';
import {
  BlogBlock,
  BookingBlock,
  ContactBlock,
  EventsBlock,
  GalleryBlock,
  JobsBlock,
  LegalBlock,
  LoginBlock,
  StoreBlock
} from './functional.jsx';
import { SiteFooterBlock, SiteHeaderBlock } from './shell.jsx';
import { CookieConsentBanner } from './ui.jsx';

export * from './catalog.js';
export { SiteFooterBlock, SiteHeaderBlock } from './shell.jsx';
export * from './ui.jsx';

export const BLOCK_RENDERERS = {
  announcement: AnnouncementBlock,
  hero: HeroBlock,
  'logo-cloud': LogoCloudBlock,
  features: FeaturesBlock,
  about: AboutBlock,
  stats: StatsBlock,
  process: ProcessBlock,
  testimonials: TestimonialsBlock,
  team: TeamBlock,
  pricing: PricingBlock,
  faq: FaqBlock,
  cta: CtaBlock,
  newsletter: NewsletterBlock,
  contact: ContactBlock,
  blog: BlogBlock,
  gallery: GalleryBlock,
  booking: BookingBlock,
  events: EventsBlock,
  jobs: JobsBlock,
  store: StoreBlock,
  login: LoginBlock,
  legal: LegalBlock
};

export function renderBlock(section, context = {}) {
  const Component = BLOCK_RENDERERS[section.moduleId];
  if (!Component) {
    return (
      <div className="border-b border-[var(--bc-border)] px-6 py-10 text-center text-xs text-[var(--bc-fg-muted)]">
        Unknown block module: {section.moduleId}
      </div>
    );
  }
  return (
    <Component
      layout={section.layoutId}
      data={section.data || {}}
      site={context.site || {}}
      dbData={context.dbData || {}}
      previewMode={Boolean(context.previewMode)}
    />
  );
}

export function SitePageRenderer({
  site = {},
  pages = [],
  sections = [],
  dbData = {},
  resolvedTheme = null,
  headerLayout = 'header-classic',
  footerLayout = 'footer-columns',
  previewMode = false,
  selectedSectionId = null,
  onSelectSection = null,
  onNavigate = null
}) {
  const cssVars = resolvedTheme?.cssVars || {};
  const googleFontsUrl = resolvedTheme?.fonts?.googleFontsUrl || null;
  const visibleSections = (sections || [])
    .filter((s) => s.visible !== false)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

  return (
    <div
      style={{
        ...cssVars,
        backgroundColor: 'var(--bc-bg, #ffffff)',
        color: 'var(--bc-fg, #111214)',
        fontFamily: 'var(--bc-font-body, system-ui, sans-serif)'
      }}
      className="min-h-full w-full antialiased"
    >
      {googleFontsUrl ? <link rel="stylesheet" href={googleFontsUrl} /> : null}

      <SiteHeaderBlock
        layout={headerLayout || site.headerLayout || 'header-classic'}
        site={site}
        pages={pages}
        onNavigate={onNavigate}
      />

      <main>
        {visibleSections.length === 0 ? (
          <div className="px-6 py-24 text-center text-sm" style={{ color: 'var(--bc-fg-muted)' }}>
            This page has no visible sections yet. Add a section from the builder sidebar.
          </div>
        ) : (
          visibleSections.map((section) => {
            const isSelected = previewMode && selectedSectionId === section.id;
            return (
              <div
                key={section.id}
                onClick={previewMode && onSelectSection ? () => onSelectSection(section.id) : undefined}
                style={
                  isSelected
                    ? { outline: '2px solid var(--bc-accent)', outlineOffset: '-2px' }
                    : undefined
                }
                className={previewMode ? 'relative cursor-pointer transition-opacity' : 'relative'}
              >
                {previewMode && isSelected ? (
                  <div
                    style={{
                      backgroundColor: 'var(--bc-accent)',
                      color: 'var(--bc-accent-fg)'
                    }}
                    className="pointer-events-none absolute top-2 right-2 z-10 rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                  >
                    {section.moduleId} · {section.layoutId}
                  </div>
                ) : null}
                {renderBlock(section, { site, dbData, previewMode })}
              </div>
            );
          })
        )}
      </main>

      <SiteFooterBlock
        layout={footerLayout || site.footerLayout || 'footer-columns'}
        site={site}
        pages={pages}
        onNavigate={onNavigate}
      />

      {!previewMode && site.cookieBannerEnabled !== false ? (
        <CookieConsentBanner siteName={site.businessName || site.name || 'this site'} enabled />
      ) : null}
    </div>
  );
}
