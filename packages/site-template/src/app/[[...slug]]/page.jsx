import React from 'react';
import { notFound } from 'next/navigation';
import { resolveTheme } from '../../lib/design-system/index.js';
import { SitePageRenderer } from '../../components/blocks/index.jsx';
import { buildSiteJsonLd } from '../../lib/seo-jsonld.js';
import { loadSiteState } from '../../lib/site-loader.js';

export const dynamic = 'force-dynamic';

function normalizeSlug(slugSegments) {
  if (!slugSegments || slugSegments.length === 0) return '/';
  return slugSegments.join('/').replace(/^\/+/, '');
}

function findMatchingPage(pages, slug) {
  const clean = slug === '/' ? '/' : slug.replace(/^\/+/, '');
  return (
    pages.find((p) => {
      const pSlug = p.slug === '/' ? '/' : String(p.slug || '').replace(/^\/+/, '');
      return pSlug === clean;
    }) || null
  );
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const slug = normalizeSlug(resolvedParams?.slug);
  try {
    const state = loadSiteState();
    const page = findMatchingPage(state.pages, slug);
    const siteName = state.settings?.businessName || 'Website';
    if (!page) {
      return { title: siteName };
    }
    return {
      title: page.seoTitle ? `${page.seoTitle} — ${siteName}` : `${page.title} — ${siteName}`,
      description: page.seoDescription || state.settings?.tagline || ''
    };
  } catch {
    return { title: 'Website' };
  }
}

export default async function DynamicSitePage({ params }) {
  const resolvedParams = await params;
  const slug = normalizeSlug(resolvedParams?.slug);
  const state = loadSiteState();
  const page = findMatchingPage(state.pages, slug);

  if (!page) {
    notFound();
  }

  const resolvedTheme = resolveTheme(state.theme);
  const jsonLd = buildSiteJsonLd(state, slug);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <SitePageRenderer
        site={state.settings}
        pages={state.pages}
        sections={page.sections}
        dbData={{ ...state.dbData, legalDocs: state.legalDocs }}
        resolvedTheme={resolvedTheme}
        headerLayout={state.settings.headerLayout}
        footerLayout={state.settings.footerLayout}
        previewMode={false}
      />
    </>
  );
}
