import { renderSectionHtml } from '../../base/shared/section-renderer.js';

// The CTA renders as a homepage section, not a standalone route.
export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const data = ctx.readModuleData('cta', {});
  const layout =
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('cta') : '') ||
    ctx.getModule?.('cta')?.registration?.config?.layout ||
    'cta-band';
  return {
    title: data.heading || 'Call to Action',
    html: renderSectionHtml('cta-banner', layout, data, ctx, 'cta')
  };
}
