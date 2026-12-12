export function getStatsData(ctx) {
  return ctx.readModuleData('stats', { eyebrow: '', heading: '', metrics: [] });
}
export function saveStatsData(ctx, payload) {
  const cur = getStatsData(ctx);
  return ctx.writeModuleData('stats', { ...cur, ...payload, metrics: Array.isArray(payload.metrics) ? payload.metrics : cur.metrics });
}
