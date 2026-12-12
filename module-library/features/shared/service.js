export function getFeaturesData(ctx) {
  return ctx.readModuleData('features', { eyebrow: '', heading: 'Features', description: '', showcaseImage: { url: '', alt: '' }, items: [] });
}
export function saveFeaturesData(ctx, payload) {
  const cur = getFeaturesData(ctx);
  return ctx.writeModuleData('features', {
    ...cur,
    ...payload,
    showcaseImage: payload.showcaseImage ?? cur.showcaseImage,
    items: Array.isArray(payload.items) ? payload.items : cur.items
  });
}
