import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderSectionHtml } from '../module-library/base/shared/section-renderer.js';
import * as announcementModule from '../module-library/announcement/public/index.js';
import * as logoCloudModule from '../module-library/logo-cloud/public/index.js';
import * as newsletterModule from '../module-library/newsletter/public/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const MODULES = {
  'logo-cloud': {
    expected: ['logo-cloud-grid', 'logo-cloud-titled', 'logo-cloud-panel'],
    defaultLayout: 'logo-cloud-grid',
    data: {
      eyebrow: 'Trusted by teams at',
      heading: 'Trusted by many',
      description: 'Partners building with us.',
      logos: [
        { name: 'Northwind', href: '/partners/northwind', image: { url: '', alt: '' } },
        { name: 'Contoso', href: '', image: { url: '/logo.svg', alt: 'Contoso' } }
      ]
    },
    markers: ['Northwind', 'Contoso']
  },
  newsletter: {
    expected: ['newsletter-inline', 'newsletter-centered', 'newsletter-dark'],
    defaultLayout: 'newsletter-inline',
    data: {
      eyebrow: 'The Friday Brief',
      heading: 'One email a week',
      description: 'What shipped in design and code.',
      placeholder: 'you@company.com',
      buttonLabel: 'Subscribe',
      helpText: 'No spam.',
      privacyLabel: 'Privacy policy',
      privacyHref: '/privacy',
      benefits: ['Early access', 'Release notes']
    },
    markers: ['One email a week']
  },
  announcement: {
    expected: ['announcement-bar', 'announcement-dismiss', 'announcement-card'],
    defaultLayout: 'announcement-bar',
    data: {
      heading: 'New: shared dashboards',
      text: 'Invite clients to view live reports.',
      linkLabel: "See what's new",
      linkHref: '/changelog',
      tone: 'primary',
      dismissible: true
    },
    markers: ['Invite clients to view live reports.']
  }
};

function makeCtx() {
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
        .replace(/"/g, '&quot;')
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

test('announcement bar and dismissible variants differ on the dismiss control', () => {
  const bar = renderSectionHtml('announcement', 'announcement-bar', MODULES.announcement.data, makeCtx(), 'announcement');
  const dismiss = renderSectionHtml(
    'announcement',
    'announcement-dismiss',
    MODULES.announcement.data,
    makeCtx(),
    'announcement'
  );
  assert.doesNotMatch(bar, /data-bc-dismiss/);
  assert.match(dismiss, /data-bc-dismiss/);
});

test('logo cloud falls back to wordmarks when no image is set', () => {
  const html = renderSectionHtml(
    'logo-cloud',
    'logo-cloud-grid',
    MODULES['logo-cloud'].data,
    makeCtx(),
    'logo-cloud'
  );
  assert.match(html, /bc-logo-cloud-wordmark[^>]*>Northwind</);
  assert.match(html, /<img[^>]+src="\/logo\.svg"/);
});

test('newsletter dark layout renders benefits next to the form', () => {
  const html = renderSectionHtml(
    'newsletter',
    'newsletter-dark',
    MODULES.newsletter.data,
    makeCtx(),
    'newsletter'
  );
  assert.match(html, /bc-newsletter-benefits/);
  assert.match(html, /Early access/);
  assert.match(html, /data-bc-newsletter/);
});

test('module render wrappers follow the configured layout', () => {
  const wrappers = {
    'logo-cloud': logoCloudModule,
    newsletter: newsletterModule,
    announcement: announcementModule
  };

  for (const [moduleId, wrapper] of Object.entries(wrappers)) {
    const spec = MODULES[moduleId];
    const ctx = {
      ...makeCtx(),
      readModuleData: () => spec.data,
      getModuleLayout: () => spec.defaultLayout
    };
    const rendered = wrapper.render({ ctx });
    assert.match(
      rendered.html,
      new RegExp(`bc-block-${spec.defaultLayout}`),
      `${moduleId} wrapper should render the configured layout`
    );
  }
});

