import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/hero';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('hero');
  const data = ctx.readModuleData('hero', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('hero') : '') ||
    'editorial-frame';
  return {
    title: data.heading || 'Hero Banner',
    html: renderSectionHtml('hero', layout, data, ctx, 'hero')
  };
}
