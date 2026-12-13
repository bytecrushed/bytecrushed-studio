import { renderSectionHtml } from '../../base/shared/section-renderer.js';

export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const mod = ctx.getModule?.('text');
  const data = ctx.readModuleData('text', {});
  const layout =
    mod?.registration?.config?.layout ||
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('text') : '') ||
    'text-centered';
  return {
    title: data.heading || 'Text Section',
    html: renderSectionHtml('text', layout, data, ctx, 'text')
  };
}
