import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderSectionHtml } from '../module-library/base/shared/section-renderer.js';
import * as aboutModule from '../module-library/about/public/index.js';
import * as contactModule from '../module-library/contact/public/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MODULES = {
  features: {
    expected: ['feature-grid', 'feature-split', 'feature-steps'],
    defaultLayout: 'feature-grid',
    data: {
      eyebrow: 'What we do',
      heading: 'Built for growth',
      description: 'Everything your team needs in one place.',
      items: [
        { title: 'Fast setup', description: 'Launch in minutes.' },
        { title: 'Clear insights', description: 'Know what is working.' },
        { title: 'Team ready', description: 'Share access safely.' }
      ]
    },
    markers: ['Fast setup']
  },
  stats: {
    expected: ['stat-bordered', 'stat-icon', 'stat-stacked'],
    defaultLayout: 'stat-bordered',
    data: {
      eyebrow: 'By the numbers',
      heading: 'Trusted at scale',
      metrics: [
        { value: '12k+', label: 'Teams onboarded' },
        { value: '40+', label: 'Integrations' },
        { value: '99.9%', label: 'Uptime' }
      ]
    },
    markers: ['12k+', 'Teams onboarded']
  },
  testimonials: {
    expected: ['quote-cards', 'quote-rating', 'quote-centered'],
    defaultLayout: 'quote-cards',
    data: {
      eyebrow: 'Loved by teams',
      heading: 'What customers say',
      quotes: [
        { quote: 'It changed how we ship.', author: 'Dana Okafor', role: 'Head of Design', rating: 5 },
        { quote: 'Our team finally has one source of truth.', author: 'Sam Patel', role: 'COO', rating: 4 }
      ]
    },
    markers: ['It changed how we ship.', 'Dana Okafor']
  },
  team: {
    expected: ['team-cards', 'team-profiles', 'team-compact'],
    defaultLayout: 'team-cards',
    data: {
      eyebrow: 'Our people',
      heading: 'Meet the team',
      members: [
        { name: 'Dana Okafor', role: 'Head of Design', bio: 'Designs calm interfaces.', portrait: { url: '', alt: '' } },
        { name: 'Sam Patel', role: 'Engineer', bio: 'Builds the platform.', portrait: { url: '', alt: '' } }
      ]
    },
    markers: ['Dana Okafor', 'Head of Design']
  },
  pricing: {
    expected: ['pricing-cards', 'pricing-featured', 'pricing-table'],
    defaultLayout: 'pricing-cards',
    data: {
      eyebrow: 'Pricing',
      heading: 'Simple plans',
      description: 'Pick the plan that fits.',
      tiers: [
        {
          name: 'Starter',
          price: '$19',
          period: 'month',
          description: 'For small teams.',
          features: ['1 project', 'Email support'],
          ctaLabel: 'Start free',
          ctaHref: '/signup'
        },
        {
          name: 'Pro',
          price: '$49',
          period: 'month',
          description: 'For growing teams.',
          features: ['Unlimited projects', 'Priority support'],
          featured: true,
          ctaLabel: 'Choose Pro',
          ctaHref: '/signup'
        }
      ]
    },
    markers: ['Starter', 'Pro', 'Unlimited projects']
  },
  faq: {
    expected: ['faq-accordion', 'faq-divided', 'faq-panel'],
    defaultLayout: 'faq-accordion',
    data: {
      eyebrow: 'Questions',
      heading: 'Frequently asked questions',
      items: [
        { question: 'Can I change plans later?', answer: 'Yes, any time.' },
        { question: 'Do you offer refunds?', answer: 'Within 30 days.' }
      ]
    },
    markers: ['Can I change plans later?', 'Yes, any time.']
  }
};

function makeCtx(overrides = {}) {
  return {
    getModule: () => null,
    renderImageSlot: () => '',
    resolveModuleHref: (href) => href,
    isHrefAvailable: (href) => Boolean(href),
    escapeHtml: (value) =>
      String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
    ...overrides
  };
}

for (const [moduleId, spec] of Object.entries(MODULES)) {
  test(`${moduleId} manifest matches the block catalog`, () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT, `module-library/${moduleId}/manifest.json`), 'utf8')
    );
    const dir = path.join(ROOT, `blocks/catalog/${moduleId}`);
    const catalog = fs
      .readdirSync(dir)
      .filter((file) => file.endsWith('.json'))
      .map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    assert.deepEqual(
      manifest.layouts.map((layout) => layout.id),
      spec.expected
    );
    assert.deepEqual(
      catalog.map((entry) => entry.id),
      spec.expected
    );
    assert.equal(manifest.configSchema.layout.default, spec.defaultLayout);
    assert.deepEqual(manifest.configSchema.layout.options, spec.expected);
    assert.equal(
      manifest.layouts.find((layout) => layout.default)?.id,
      spec.defaultLayout
    );
  });

  test(`${moduleId} layouts render their own markup`, () => {
    for (const layout of spec.expected) {
      const html = renderSectionHtml(moduleId, layout, spec.data, makeCtx(), moduleId);
      assert.match(html, new RegExp(`bc-block-${layout}`), `${layout} should render a marker`);
      for (const marker of spec.markers) {
        assert.ok(html.includes(marker), `${layout} should include "${marker}"`);
      }
      assert.doesNotMatch(html, /undefined/, `${layout} should not leak undefined`);
    }
  });
}

test('retired layout ids alias to the HyperUI-derived layouts', () => {
  const aliases = {
    features: ['feature-wall', 'feature-grid'],
    stats: ['stat-bar', 'stat-bordered'],
    testimonials: ['quote-wall', 'quote-cards'],
    team: ['team-grid', 'team-cards'],
    faq: ['faq-list', 'faq-accordion'],
    about: ['editorial-split', 'about-split'],
    contact: ['split-editorial', 'contact-split']
  };

  for (const [moduleId, [legacy, replacement]] of Object.entries(aliases)) {
    const ctx = makeCtx();
    if (moduleId === 'about') {
      const legacyHtml = aboutModule
        .render({ ctx: { ...ctx, readModuleData: () => ({ heading: 'About' }), getModuleLayout: () => legacy } })
        .html;
      assert.match(legacyHtml, /bc-block-about-split/);
      continue;
    }
    if (moduleId === 'contact') {
      const legacyHtml = contactModule
        .render({
          ctx: {
            ...ctx,
            readModuleData: () => ({ settings: { fields: [] }, submissions: [] }),
            getModuleLayout: () => legacy
          }
        })
        .html;
      assert.match(legacyHtml, /bc-block-contact-split/);
      continue;
    }
    const spec = MODULES[moduleId];
    assert.equal(
      renderSectionHtml(moduleId, legacy, spec.data, ctx, moduleId),
      renderSectionHtml(moduleId, replacement, spec.data, ctx, moduleId),
      `${legacy} should alias ${replacement}`
    );
  }
});

test('about renders each HyperUI-derived layout', () => {
  const data = {
    eyebrow: 'Our story',
    heading: 'About Northwind',
    intro: 'We build tools for teams.',
    body: 'First paragraph.\nSecond paragraph.',
    values: [{ title: 'Craft', description: 'Care in the details.' }],
    featureImage: { url: '', alt: '' },
    secondaryImage: { url: '', alt: '' }
  };
  for (const layout of ['about-split', 'about-wide', 'about-stacked']) {
    const rendered = aboutModule.render({
      ctx: makeCtx({
        readModuleData: () => data,
        getModuleLayout: () => layout,
        getBusinessDetails: () => ({ businessName: 'Northwind', brandLogo: {} })
      })
    });
    assert.match(rendered.html, new RegExp(`bc-block-${layout}`));
    assert.ok(rendered.html.includes('About Northwind'));
    assert.doesNotMatch(rendered.html, /undefined/);
  }
});

test('contact renders each HyperUI-derived layout', () => {
  const data = {
    settings: {
      eyebrow: 'Say hello',
      heading: 'Contact us',
      description: 'We reply within a day.',
      contactEmail: 'hello@example.com',
      fields: [
        { name: 'name', label: 'Name', type: 'text', required: true },
        { name: 'email', label: 'Email', type: 'email', required: true },
        { name: 'message', label: 'Message', type: 'textarea', required: false }
      ]
    },
    submissions: []
  };
  for (const layout of ['contact-split', 'contact-form', 'contact-grid']) {
    const rendered = contactModule.render({
      ctx: makeCtx({
        readModuleData: () => data,
        getModuleLayout: () => layout
      })
    });
    assert.match(rendered.html, new RegExp(`bc-block-${layout}`));
    assert.ok(rendered.html.includes('Contact us'));
    assert.doesNotMatch(rendered.html, /undefined/);
  }
});
