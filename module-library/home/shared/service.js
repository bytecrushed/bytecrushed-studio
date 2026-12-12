export function getHomeData(ctx) {
  return ctx.readModuleData('home', {
    heroEyebrow: 'Lorem Ipsum',
    heroHeading: 'Lorem ipsum dolor sit amet.',
    heroSubtitle: '',
    primaryCtaLabel: 'Get Started',
    primaryCtaHref: '/contact',
    secondaryCtaLabel: '',
    secondaryCtaHref: '',
    heroImage: { url: '', alt: '' },
    aboutEyebrow: 'About',
    aboutHeading: 'About Us',
    aboutBody: '',
    aboutImage: { url: '', alt: '' },
    highlightsHeading: 'Highlights',
    highlights: []
  });
}

export function saveHomeData(ctx, payload) {
  const current = getHomeData(ctx);
  const next = {
    ...current,
    ...payload,
    heroImage: payload.heroImage ?? current.heroImage,
    aboutImage: payload.aboutImage ?? current.aboutImage,
    highlights: Array.isArray(payload.highlights) ? payload.highlights : current.highlights
  };
  return ctx.writeModuleData('home', next);
}
