export function getGalleryData(ctx) {
  return ctx.readModuleData('gallery', {
    galleryEyebrow: 'Portfolio',
    galleryTitle: 'Gallery',
    galleryDescription: '',
    images: []
  });
}

export function saveGalleryData(ctx, payload) {
  const current = getGalleryData(ctx);
  const next = {
    galleryEyebrow: payload.galleryEyebrow ?? current.galleryEyebrow,
    galleryTitle: payload.galleryTitle ?? current.galleryTitle,
    galleryDescription: payload.galleryDescription ?? current.galleryDescription,
    images: Array.isArray(payload.images) ? payload.images : current.images
  };
  return ctx.writeModuleData('gallery', next);
}
