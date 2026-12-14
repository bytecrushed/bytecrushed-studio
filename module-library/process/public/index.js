import { renderSectionHtml } from '../../base/shared/section-renderer.js';

// Process renders as a homepage section, not a standalone route.
export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const data = ctx.readModuleData('process', {});
  const layout =
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('process') : '') ||
    'process-timeline';
  return {
    title: data.heading || 'Process',
    html: renderSectionHtml('process', layout, data, ctx, 'process')
  };
}
