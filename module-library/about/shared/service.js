export function getAboutData(ctx) {
  return ctx.readModuleData('about', { eyebrow: 'Our Story', heading: 'About', lead: '', body: '', featureImage: { url: '', alt: '' }, secondaryImage: { url: '', alt: '' } });
}
export function saveAboutData(ctx, payload) {
  const cur = getAboutData(ctx);
  return ctx.writeModuleData('about', {
    ...cur,
    ...payload,
    featureImage: payload.featureImage ?? cur.featureImage,
    secondaryImage: payload.secondaryImage ?? cur.secondaryImage
  });
}
