import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/pricing';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('pricing');
  const data = ctx.readModuleData('pricing', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('pricing') : '') ||
    'pricing-cards';
  return {
    title: data.heading || 'Pricing & Packages',
    html: renderSectionHtml('pricing', layout, data, ctx, 'pricing')
  };
}
