import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderSectionHtml } from '../module-library/base/shared/section-renderer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const manifest = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'module-library/cta/manifest.json'), 'utf8')
);

const EXPECTED_LAYOUTS = ['cta-band', 'cta-split', 'cta-offset', 'cta-centered', 'cta-overlay'];

function makeCtx() {
  return {
    getModule: (id) => (id === 'cta' ? { manifest, registration: { config: {} } } : null),
    renderImageSlot: (slotValue, slotDef = {}, className = '') =>
      `<div class="bc-image-slot ${className}" data-url="${slotValue?.url || ''}" style="aspect-ratio:${
        slotDef.aspectRatio || '4 / 3'
      };"></div>`,
    resolveModuleHref: (href) => href,
    isHrefAvailable: (href) => Boolean(href),
    escapeHtml: (value) => String(value ?? '')
  };
}

const data = {
  eyebrow: 'Get started',
  heading: 'Ready to build?',
  description: 'Launch in minutes.',
  primaryCtaLabel: 'Start',
  primaryCtaHref: '/contact',
  secondaryCtaLabel: 'Learn more',
  secondaryCtaHref: '/about',
  bannerImage: { url: '/banner.jpg', alt: 'Banner' },
  backgroundImage: { url: '/bg.jpg', alt: 'Background' }
};

test('CTA module exposes the HyperUI-derived layouts', () => {
  assert.deepEqual(
    manifest.layouts.map((layout) => layout.id),
    EXPECTED_LAYOUTS
  );
  assert.equal(manifest.layouts.find((layout) => layout.default)?.id, 'cta-band');
  assert.equal(manifest.configSchema.layout.default, 'cta-band');
  assert.deepEqual(manifest.configSchema.layout.options, EXPECTED_LAYOUTS);
});

test('CTA manifest matches the block catalog', () => {
  const dir = path.join(ROOT, 'blocks/catalog/cta');
  const catalog = fs
    .readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')));

  assert.deepEqual(
    catalog.map((entry) => entry.id).sort(),
    EXPECTED_LAYOUTS.slice().sort()
  );
  assert.equal(catalog.filter((entry) => entry.default).length, 1);
  assert.equal(
    catalog.find((entry) => entry.default)?.id,
    manifest.layouts.find((layout) => layout.default)?.id
  );
});

test('Every CTA layout renders its own markup and keeps content', () => {
  for (const layout of EXPECTED_LAYOUTS) {
    const html = renderSectionHtml('cta-banner', layout, data, makeCtx(), 'cta');
    assert.match(html, /Ready to build\?/, `${layout} should render the heading`);
    assert.match(html, /Launch in minutes\./, `${layout} should render the description`);
    assert.match(html, new RegExp(`bc-block-${layout}`), `${layout} should render its marker class`);
  }
});

test('Retired CTA layout ids alias to the new layouts', () => {
  assert.match(
    renderSectionHtml('cta-banner', 'cta-background', data, makeCtx(), 'cta'),
    /bc-block-cta-overlay/
  );
  assert.match(
    renderSectionHtml('cta-banner', 'cta-full', data, makeCtx(), 'cta'),
    /bc-block-cta-band/
  );
  assert.match(
    renderSectionHtml('cta-banner', 'cta-minimal', data, makeCtx(), 'cta'),
    /bc-block-cta-centered/
  );
});
