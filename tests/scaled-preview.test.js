import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  DEFAULT_PREVIEW_VIEWPORT,
  PREVIEW_VIEWPORTS,
  buildScaledPreviewClientJs,
  computeScaledPreviewMetrics,
  getPreviewViewport
} from '../core/preview-system/scaled-preview.js';

test('computeScaledPreviewMetrics scales desktop, tablet, mobile, and fallback consistently', () => {
  const desktop = computeScaledPreviewMetrics(1028, 628, 'desktop');
  assert.equal(desktop.viewport.id, 'desktop');
  assert.equal(desktop.scale, 1000 / 1920);
  assert.equal(desktop.scaledWidth, 1000);
  assert.equal(desktop.scaledHeight, Math.floor(1080 * (1000 / 1920)));
  assert.equal(desktop.percent, 52);
  assert.equal(desktop.badgeText, '1920 × 1080 (16:9) • 52%');

  const mobile = computeScaledPreviewMetrics(1200, 1000, 'mobile');
  assert.equal(mobile.scale, 1);
  assert.equal(mobile.scaledWidth, 390);
  assert.equal(mobile.scaledHeight, 844);
  assert.equal(mobile.badgeText, '390 × 844 • 100%');

  const fallback = computeScaledPreviewMetrics(0, 0, 'tablet');
  assert.equal(fallback.scale, 0.4);
  assert.equal(fallback.scaledWidth, Math.floor(768 * 0.4));
  assert.equal(fallback.scaledHeight, Math.floor(1024 * 0.4));
  assert.equal(getPreviewViewport('unknown').id, DEFAULT_PREVIEW_VIEWPORT);
});

test('buildScaledPreviewClientJs produces identical scaling and updates DOM elements', () => {
  let observedCallback = null;
  class FakeResizeObserver {
    constructor(cb) {
      observedCallback = cb;
      this.disconnected = false;
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
  }

  const sandbox = {
    window: {},
    ResizeObserver: FakeResizeObserver
  };
  sandbox.window = sandbox;
  vm.runInNewContext(buildScaledPreviewClientJs(), sandbox);

  assert.ok(sandbox.bcScaledPreview, 'bcScaledPreview must attach to window');
  assert.deepEqual(JSON.parse(JSON.stringify(sandbox.bcScaledPreview.VIEWPORTS)), PREVIEW_VIEWPORTS);

  const container = { clientWidth: 1028, clientHeight: 628 };
  const stage = { style: {} };
  const frame = { style: {} };
  const badge = { textContent: '' };

  const ctrl = sandbox.bcScaledPreview.attach({
    container,
    stage,
    frame,
    badge,
    viewport: 'desktop'
  });

  const expectedDesktop = computeScaledPreviewMetrics(1028, 628, 'desktop');
  assert.equal(stage.style.width, `${expectedDesktop.scaledWidth}px`);
  assert.equal(stage.style.height, `${expectedDesktop.scaledHeight}px`);
  assert.equal(frame.style.width, '1920px');
  assert.equal(frame.style.height, '1080px');
  assert.equal(frame.style.transform, `scale(${expectedDesktop.scale})`);
  assert.equal(frame.style.transformOrigin, 'top left');
  assert.equal(badge.textContent, expectedDesktop.badgeText);

  ctrl.setViewport('tablet');
  const expectedTablet = computeScaledPreviewMetrics(1028, 628, 'tablet');
  assert.equal(stage.style.width, `${expectedTablet.scaledWidth}px`);
  assert.equal(stage.style.height, `${expectedTablet.scaledHeight}px`);
  assert.equal(frame.style.width, '768px');
  assert.equal(frame.style.height, '1024px');
  assert.equal(badge.textContent, expectedTablet.badgeText);

  container.clientWidth = 628;
  container.clientHeight = 528;
  observedCallback();
  const expectedResized = computeScaledPreviewMetrics(628, 528, 'tablet');
  assert.equal(stage.style.width, `${expectedResized.scaledWidth}px`);
  assert.equal(stage.style.height, `${expectedResized.scaledHeight}px`);

  ctrl.destroy();
});

test('generated project server.js, owner.css, and owner.js use unified bcScaledPreview', () => {
  const projectDir = path.resolve('projects/melcombe-security');
  if (!fs.existsSync(projectDir)) return;

  const serverJs = fs.readFileSync(path.join(projectDir, 'server.js'), 'utf8');
  const ownerCss = fs.readFileSync(path.join(projectDir, 'public/owner.css'), 'utf8');
  const ownerJs = fs.readFileSync(path.join(projectDir, 'public/owner.js'), 'utf8');

  assert.ok(serverJs.includes('id="bc-inline-frame-stage"'));
  assert.ok(serverJs.includes('window.bcScaledPreview.attach'));
  assert.ok(!serverJs.includes("frame.style.width = vp.width + 'px'"));
  assert.ok(ownerCss.includes('.bc-inline-frame-stage'));
  assert.ok(ownerCss.includes('transform-origin: top left'));
  assert.ok(ownerJs.includes('global.bcScaledPreview'));
});
