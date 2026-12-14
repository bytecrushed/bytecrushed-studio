import { renderSectionHtml } from '../../base/shared/section-renderer.js';

// The CTA renders as a homepage section, not a standalone route.
export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('cta');
  const data = ctx.readModuleData('cta', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('cta') : '') ||
    'cta-band';
  return {
    title: data.heading || 'Call to Action',
    html: renderSectionHtml('cta-banner', layout, data, ctx, 'cta')
  };
}
