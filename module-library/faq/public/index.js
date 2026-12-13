import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/faq';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('faq');
  const data = ctx.readModuleData('faq', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('faq') : '') ||
    'faq-list';
  return {
    title: data.heading || 'FAQ',
    html: renderSectionHtml('faq', layout, data, ctx, 'faq')
  };
}
