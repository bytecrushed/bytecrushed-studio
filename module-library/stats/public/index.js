import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/stats';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('stats');
  const data = ctx.readModuleData('stats', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('stats') : '') ||
    'stat-bar';
  return {
    title: data.heading || 'Metrics & Stats',
    html: renderSectionHtml('stats', layout, data, ctx, 'stats')
  };
}
