import { renderSectionHtml } from '../../base/shared/section-renderer.js';

// The logo cloud renders as a homepage section, not a standalone route.
export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const data = ctx.readModuleData('logo-cloud', {});
  const layout =
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('logo-cloud') : '') ||
    'logo-cloud-grid';
  return {
    title: data.heading || 'Logo Cloud',
    html: renderSectionHtml('logo-cloud', layout, data, ctx, 'logo-cloud')
  };
}
