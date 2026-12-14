import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute(pathname) {
  return pathname === '/team';
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('team');
  const data = ctx.readModuleData('team', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('team') : '') ||
    'team-grid';
  return {
    title: data.heading || 'Team & Leadership',
    html: renderSectionHtml('team', layout, data, ctx, 'team')
  };
}
