import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/features';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('features');
  const data = ctx.readModuleData('features', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('features') : '') ||
    'feature-wall';
  return {
    title: data.heading || 'Features & Capabilities',
    html: renderSectionHtml('features', layout, data, ctx, 'features')
  };
}
