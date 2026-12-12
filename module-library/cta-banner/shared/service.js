export function getCtaData(ctx) {
  return ctx.readModuleData('cta-banner', { eyebrow: '', heading: 'Lorem ipsum', description: '', primaryLabel: 'Get Started', primaryHref: '/contact', secondaryLabel: '', secondaryHref: '', bannerImage: { url: '', alt: '' } });
}
export function saveCtaData(ctx, payload) {
  const cur = getCtaData(ctx);
  return ctx.writeModuleData('cta-banner', { ...cur, ...payload, bannerImage: payload.bannerImage ?? cur.bannerImage });
}
