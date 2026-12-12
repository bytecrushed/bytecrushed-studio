export function getMediaSplitData(ctx) {
  return ctx.readModuleData('media-split', { eyebrow: '', heading: 'Lorem ipsum', body: '', ctaLabel: '', ctaHref: '/', mediaImage: { url: '', alt: '' } });
}
export function saveMediaSplitData(ctx, payload) {
  const cur = getMediaSplitData(ctx);
  return ctx.writeModuleData('media-split', { ...cur, ...payload, mediaImage: payload.mediaImage ?? cur.mediaImage });
}
