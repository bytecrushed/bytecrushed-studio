function normalizeImage(image, index) {
  const caption = String(image?.caption || '');
  return {
    id: image?.id || 'slot-' + (index + 1),
    url: String(image?.url || ''),
    caption,
    alt: String(image?.alt || caption),
    collection: String(image?.collection || '')
  };
}

export function getGalleryData(ctx) {
  const data = ctx.readModuleData('gallery', {
    galleryEyebrow: 'Portfolio',
    galleryTitle: 'Gallery',
    galleryDescription: '',
    images: []
  });
  return {
    ...data,
    images: (data.images || []).map(normalizeImage)
  };
}

export function saveGalleryData(ctx, payload) {
  const current = getGalleryData(ctx);
  const images = Array.isArray(payload.images)
    ? payload.images.map(normalizeImage)
    : current.images;
  const next = {
    galleryEyebrow: payload.galleryEyebrow ?? current.galleryEyebrow,
    galleryTitle: payload.galleryTitle ?? current.galleryTitle,
    galleryDescription: payload.galleryDescription ?? current.galleryDescription,
    images
  };
  return ctx.writeModuleData('gallery', next);
}

export function getGalleryCollections(ctx) {
  const data = getGalleryData(ctx);
  return Array.from(new Set((data.images || []).map((image) => image.collection).filter(Boolean)));
}
