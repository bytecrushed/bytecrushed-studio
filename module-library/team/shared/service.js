export function getTeamData(ctx) {
  return ctx.readModuleData('team', { eyebrow: 'Leadership', heading: 'Our Team', members: [] });
}
export function saveTeamData(ctx, payload) {
  const cur = getTeamData(ctx);
  return ctx.writeModuleData('team', { ...cur, ...payload, members: Array.isArray(payload.members) ? payload.members : cur.members });
}
