export function getAboutData(ctx) {
  return ctx.readModuleData('about', {});
}

export function saveAboutData(ctx, payload = {}) {
  const current = getAboutData(ctx);
  const next = {
    ...current,
    eyebrow: payload.eyebrow !== undefined ? String(payload.eyebrow || '') : current.eyebrow,
    heading: payload.heading !== undefined ? String(payload.heading || '') : current.heading,
    intro: payload.intro !== undefined ? String(payload.intro || '') : current.intro,
    body: payload.body !== undefined ? String(payload.body || '') : current.body,
    featureImage:
      payload.featureImage !== undefined
        ? { url: String(payload.featureImage?.url || ''), alt: String(payload.featureImage?.alt || '') }
        : current.featureImage,
    secondaryImage:
      payload.secondaryImage !== undefined
        ? { url: String(payload.secondaryImage?.url || ''), alt: String(payload.secondaryImage?.alt || '') }
        : current.secondaryImage,
    values: Array.isArray(payload.values)
      ? payload.values.map((item) => ({
          title: String(item?.title || '').trim(),
          description: String(item?.description || '').trim()
        }))
      : current.values
  };
  return ctx.writeModuleData('about', next);
}
