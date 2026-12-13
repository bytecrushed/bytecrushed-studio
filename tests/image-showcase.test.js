import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { render as renderHome } from '../module-library/home/public/index.js';
import { getHomeSectionsConfig } from '../module-library/home/shared/service.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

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
      const ratio = slotDef.aspectRatio || '4 / 3';
      return `<div class="bc-image-slot ${className}" data-url="${url}" data-alt="${alt}" style="aspect-ratio:${ratio};"></div>`;
    },
    escapeHtml: (v) => String(v ?? '')
  };
}

function makeItems(count) {
  return Array.from({ length: count }, (_, i) => ({
    image: { url: `/img-${i + 1}.jpg`, alt: `Image ${i + 1}` }
  }));
}

test('Image Showcase manifest defines exactly 3 distinct layouts with image-grid as default', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  const imagesSection = manifest.sectionCatalog.find((s) => s.id === 'images');
  assert.ok(imagesSection, 'images section should exist in sectionCatalog');
  assert.equal(imagesSection.layouts.length, 3);
  assert.deepEqual(
    imagesSection.layouts.map((l) => l.id),
    ['image-grid', 'image-collage', 'image-strip']
  );
  assert.equal(imagesSection.layouts.find((l) => l.default)?.id, 'image-grid');
});

test('Legacy removed Image Showcase layouts normalize cleanly to image-grid', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  for (const legacy of ['image-masonry', 'image-full', 'image-duo']) {
    const ctx = makeCtx(manifest, [{ id: 'images', type: 'images', enabled: true, layout: legacy }]);
    const sections = getHomeSectionsConfig(ctx);
    assert.equal(sections.length, 1);
    assert.equal(sections[0].layout, 'image-grid', `legacy layout "${legacy}" should normalize to image-grid`);
  }
});

test('All 3 Image Showcase layouts render every image and stay balanced for counts 1..12', () => {
  const manifest = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'module-library/home/manifest.json'), 'utf8')
  );
  const layouts = ['image-grid', 'image-collage', 'image-strip'];
  for (const layout of layouts) {
    for (let count = 1; count <= 12; count += 1) {
      const items = makeItems(count);
      const ctx = makeCtx(
        manifest,
        [{ id: 'images', type: 'images', enabled: true, layout }],
        { images: { items } }
      );
      const { html } = renderHome({ ctx });

      const renderedSlots = [...html.matchAll(/class="bc-image-slot\b/g)];
      assert.equal(
        renderedSlots.length,
        count,
        `${layout} with ${count} images should render exactly ${count} slots`
      );

      for (let i = 1; i <= count; i += 1) {
        assert.ok(
          html.includes(`data-url="/img-${i}.jpg"`),
          `${layout} with ${count} images should include /img-${i}.jpg`
        );
      }

      if (layout === 'image-grid') {
        const rowCols = [...html.matchAll(/data-cols="(\d+)"/g)].map((m) => Number(m[1]));
        assert.equal(
          rowCols.reduce((a, b) => a + b, 0),
          count,
          `image-grid row counts should sum to ${count}`
        );
        if (count >= 2) {
          assert.ok(
            rowCols.every((c) => c === 2 || c === 3),
            `image-grid with ${count} images must not have 1-item orphan rows (got [${rowCols}])`
          );
        }
      }

      if (layout === 'image-collage') {
        if (count === 2) {
          assert.ok(html.includes('bc-image-collage-pair'), 'image-collage with 2 images uses aligned pair');
        } else if (count >= 3) {
          const rowCols = [...html.matchAll(/data-cols="(\d+)"/g)].map((m) => Number(m[1]));
          assert.equal(
            rowCols.reduce((a, b) => a + b, 0),
            count - 1,
            `image-collage supporting rows should sum to ${count - 1}`
          );
          assert.ok(
            rowCols.every((c) => c === 2 || c === 3),
            `image-collage with ${count} images must not have 1-item orphan supporting rows (got [${rowCols}])`
          );
        }
      }
    }
  }
});

test('Website generator CSS includes aligned Image Showcase rules and drops removed layouts', () => {
  const generatorSrc = fs.readFileSync(
    path.join(ROOT, 'core/website-generator/index.js'),
    'utf8'
  );
  assert.ok(generatorSrc.includes('.bc-image-grid-row'));
  assert.ok(generatorSrc.includes('.bc-image-collage-pair'));
  assert.ok(generatorSrc.includes('flex: 1 0 82%'));
  assert.ok(!generatorSrc.includes('.bc-image-masonry'));
  assert.ok(!generatorSrc.includes('.bc-image-full'));
  assert.ok(!generatorSrc.includes('.bc-image-duo'));
});
