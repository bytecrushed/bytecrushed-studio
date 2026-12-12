export function getGalleryData(ctx) {
  return ctx.readModuleData('gallery', { galleryTitle: 'Gallery', galleryDescription: '', images: [] });
}

export function saveGalleryData(ctx, payload) {
  const current = getGalleryData(ctx);
  const next = {
    galleryTitle: payload.galleryTitle ?? current.galleryTitle,
    galleryDescription: payload.galleryDescription ?? current.galleryDescription,
    images: Array.isArray(payload.images) ? payload.images : current.images
  };
  return ctx.writeModuleData('gallery', next);
}
