import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/testimonials';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('testimonials');
  const data = ctx.readModuleData('testimonials', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('testimonials') : '') ||
    'quote-wall';
  return {
    title: data.heading || 'Testimonials & Quotes',
    html: renderSectionHtml('testimonials', layout, data, ctx, 'testimonials')
  };
}
