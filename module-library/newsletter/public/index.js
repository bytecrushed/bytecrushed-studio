import { renderSectionHtml } from '../../base/shared/section-renderer.js';

// The newsletter renders as a homepage section, not a standalone route.
export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const data = ctx.readModuleData('newsletter', {});
  const layout =
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('newsletter') : '') ||
    'newsletter-inline';
  return {
    title: data.heading || 'Newsletter',
    html: renderSectionHtml('newsletter', layout, data, ctx, 'newsletter')
  };
}
