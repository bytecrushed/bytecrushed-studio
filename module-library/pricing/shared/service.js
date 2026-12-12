export function getPricingData(ctx) {
  return ctx.readModuleData('pricing', { eyebrow: 'Packages', heading: 'Pricing', description: '', tiers: [] });
}
export function savePricingData(ctx, payload) {
  const cur = getPricingData(ctx);
  return ctx.writeModuleData('pricing', { ...cur, ...payload, tiers: Array.isArray(payload.tiers) ? payload.tiers : cur.tiers });
}
