export function getSectionData(ctx) {
  return ctx.readModuleData('hero', {});
}

export function saveSectionData(ctx, payload) {
  const current = getSectionData(ctx);
  const next = { ...current };
  for (const [key, value] of Object.entries(payload || {})) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      next[key] = { ...(current[key] || {}), ...value };
    } else if (value !== undefined) {
      next[key] = value;
    }
  }
  return ctx.writeModuleData('hero', next);
}
