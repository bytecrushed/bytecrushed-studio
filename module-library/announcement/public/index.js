import { renderSectionHtml } from '../../base/shared/section-renderer.js';

// The announcement renders as a homepage section, not a standalone route.
export function matchRoute() {
  return false;
}

export function render({ ctx }) {
  const data = ctx.readModuleData('announcement', {});
  const layout =
    (typeof ctx.getModuleLayout === 'function' ? ctx.getModuleLayout('announcement') : '') ||
    'announcement-bar';
  return {
    title: data.heading || 'Announcement',
    html: renderSectionHtml('announcement', layout, data, ctx, 'announcement')
  };
}
