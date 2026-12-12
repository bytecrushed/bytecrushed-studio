export function getFaqData(ctx) {
  return ctx.readModuleData('faq', { eyebrow: 'FAQ', heading: 'Frequently Asked Questions', items: [] });
}
export function saveFaqData(ctx, payload) {
  const cur = getFaqData(ctx);
  return ctx.writeModuleData('faq', { ...cur, ...payload, items: Array.isArray(payload.items) ? payload.items : cur.items });
}
