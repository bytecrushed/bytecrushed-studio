export function getTestimonialsData(ctx) {
  return ctx.readModuleData('testimonials', { eyebrow: 'Testimonials', heading: 'Testimonials', quotes: [] });
}
export function saveTestimonialsData(ctx, payload) {
  const cur = getTestimonialsData(ctx);
  return ctx.writeModuleData('testimonials', { ...cur, ...payload, quotes: Array.isArray(payload.quotes) ? payload.quotes : cur.quotes });
}
