import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { render as renderHome } from '../module-library/home/public/index.js';
import { DEFAULT_HOME_SECTIONS, getHomeSectionsConfig } from '../module-library/home/shared/service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const EXPECTED_HERO_LAYOUTS = [
  'editorial-frame',
  'poster-grid',
  'monolith-split',
  'magazine-masthead',
  'floating-dossier',
  'centered-stage',
  'type-manifesto'
];

const LEGACY_HERO_LAYOUTS = [
  'poster-overlay',
  'fullscreen-center',
  'background-panel',
  'offset-editorial',
  'split-feature',
  'minimal-stack'
];

function makeCtx(homeManifest, configuredSections = null, moduleData = {}) {
  return {
    getModule: (id) =>
      id === 'home'
        ? {
            manifest: homeManifest,
            registration: configuredSections ? { config: { sections: configuredSections } } : {}
          }
        : null,
    readModuleData: (id, fallback = {}) => (id === 'home' ? moduleData : fallback),
    renderImageSlot: (slotValue, slotDef = {}, className = '') => {
      const url = slotValue?.url || '';
      const alt = slotValue?.alt || slotDef.label || '';
      const ratio = slotDef.aspectRatio || '16 / 10';
      return `<div class="bc-image-slot ${className}" data-url="${url}" data-alt="${alt}" style="aspect-ratio:${ratio};"></div>`;
    },
    resolveModuleHref: (href) => href,
    isHrefAvailable: (href) => Boolean(href),
    escapeHtml: (v) => String(v ?? '')
  };
}

test('Home Hero manifest defines 7 distinct layouts with editorial-frame as default', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  const heroSection = manifest.sectionCatalog.find((s) => s.id === 'hero');
  assert.ok(heroSection, 'hero section should exist in sectionCatalog');
  assert.deepEqual(
    heroSection.layouts.map((l) => l.id),
    EXPECTED_HERO_LAYOUTS
  );
  assert.equal(heroSection.layouts.find((l) => l.default)?.id, 'editorial-frame');
  const defaultHero = DEFAULT_HOME_SECTIONS.find((s) => s.id === 'hero');
  assert.equal(defaultHero?.layout, 'editorial-frame');
});

test('Legacy removed Hero layouts normalize cleanly to editorial-frame', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  for (const legacy of LEGACY_HERO_LAYOUTS) {
    const ctx = makeCtx(manifest, [{ id: 'hero', type: 'hero', enabled: true, layout: legacy }]);
    const sections = getHomeSectionsConfig(ctx);
    assert.equal(sections.length, 1);
    assert.equal(
      sections[0].layout,
      'editorial-frame',
      `legacy layout "${legacy}" should normalize to editorial-frame`
    );
  }
});

test('All 7 Hero layouts render distinct architectural markup and preserve hero content', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  const expectedClassByLayout = {
    'editorial-frame': 'bc-hero-frame-shell',
    'poster-grid': 'bc-hero-poster-grid',
    'monolith-split': 'bc-hero-monolith-grid',
    'magazine-masthead': 'bc-hero-masthead-strip',
    'floating-dossier': 'bc-hero-dossier',
    'centered-stage': 'bc-hero-stage-frame',
    'type-manifesto': 'bc-hero-manifesto-grid'
  };

  const heroData = {
    eyebrow: 'ISSUE 01 / STUDIO',
    heading: 'Architecture Built To Endure',
    subheading: 'Precision systems and spatial craft for modern teams.',
    primaryCtaLabel: 'Start Project',
    primaryCtaHref: '/contact',
    heroImage: { url: '/hero-shot.jpg', alt: 'Hero architectural shot' }
  };

  for (const layout of EXPECTED_HERO_LAYOUTS) {
    const ctx = makeCtx(
      manifest,
      [{ id: 'hero', type: 'hero', enabled: true, layout }],
      { hero: heroData }
    );
    const { html } = renderHome({ ctx });

    assert.ok(html.includes(expectedClassByLayout[layout]), `${layout} should include ${expectedClassByLayout[layout]}`);
    assert.ok(html.includes('ISSUE 01 / STUDIO'), `${layout} should render eyebrow`);
    assert.ok(html.includes('Architecture Built To Endure'), `${layout} should render heading`);
    assert.ok(html.includes('Precision systems and spatial craft'), `${layout} should render subheading`);
    assert.ok(html.includes('Start Project'), `${layout} should render CTA label`);
    assert.ok(html.includes('href="/contact"'), `${layout} should render CTA link`);

    if (layout === 'type-manifesto') {
      assert.ok(!html.includes('bc-image-slot'), 'type-manifesto should remain image-free');
    } else {
      assert.ok(html.includes('data-url="/hero-shot.jpg"'), `${layout} should render heroImage slot`);
    }
  }
});

test('All 7 Hero layouts degrade cleanly when optional fields are omitted', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  const minimalData = {
    eyebrow: '',
    heading: 'Minimal Headline',
    subheading: '',
    primaryCtaLabel: '',
    primaryCtaHref: '',
    heroImage: { url: '', alt: '' }
  };

  for (const layout of EXPECTED_HERO_LAYOUTS) {
    const ctx = makeCtx(
      manifest,
      [{ id: 'hero', type: 'hero', enabled: true, layout }],
      { hero: minimalData }
    );
    const { html } = renderHome({ ctx });
    assert.ok(html.includes('Minimal Headline'), `${layout} should render heading`);
    assert.ok(!html.includes('bc-eyebrow'), `${layout} should omit eyebrow when empty`);
    assert.ok(!html.includes('bc-lead'), `${layout} should omit subheading when empty`);
    assert.ok(!html.includes('bc-hero-actions'), `${layout} should omit CTA when empty`);
  }
});

test('Website generator CSS defines all 7 rebuilt Hero layouts and drops removed legacy hero classes', () => {
  const source = fs.readFileSync(path.join(ROOT, 'core/website-generator/index.js'), 'utf8');
  const requiredSelectors = [
    '.bc-hero-frame-shell',
    '.bc-hero-poster-grid',
    '.bc-hero-monolith-grid',
    '.bc-hero-masthead-strip',
    '.bc-hero-dossier',
    '.bc-hero-stage-frame',
    '.bc-hero-manifesto-grid'
  ];
  for (const selector of requiredSelectors) {
    assert.ok(source.includes(selector), `site.css should include ${selector}`);
  }

  const removedSelectors = [
    '.bc-hero-offset-grid',
    '.bc-hero-fullscreen',
    '.bc-hero-panel-section',
    '.bc-hero-minimal'
  ];
  for (const selector of removedSelectors) {
    assert.ok(!source.includes(selector), `site.css should remove legacy ${selector}`);
  }
});
