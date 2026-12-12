export function getHeroData(ctx) {
  return ctx.readModuleData('hero', { eyebrow: '', heading: 'Lorem ipsum dolor sit amet.', subheading: '', primaryCtaLabel: '', primaryCtaHref: '/', secondaryCtaLabel: '', secondaryCtaHref: '', heroImage: { url: '', alt: '' } });
}
export function saveHeroData(ctx, payload) {
  const cur = getHeroData(ctx);
  return ctx.writeModuleData('hero', { ...cur, ...payload, heroImage: payload.heroImage ?? cur.heroImage });
}
