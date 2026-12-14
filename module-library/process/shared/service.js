export function getSectionData(ctx) {
  return ctx.readModuleData('process', {});
}

export function saveSectionData(ctx, payload) {
  const current = getSectionData(ctx);
  const next = { ...current };
  for (const [key, value] of Object.entries(payload || {})) {
    if (value !== undefined) next[key] = value;
  }
  return ctx.writeModuleData('process', next);
}
