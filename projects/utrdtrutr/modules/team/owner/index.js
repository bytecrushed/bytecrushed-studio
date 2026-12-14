import { getSectionData, saveSectionData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const members = Array.isArray(body?.members)
      ? body.members
          .map((item) => ({
            name: String(item?.name || '').trim(),
            role: String(item?.role || '').trim(),
            bio: String(item?.bio || '').trim(),
            portrait: {
              url: String(item?.portrait?.url || '').trim(),
              alt: String(item?.portrait?.alt || item?.name || '').trim()
            }
          }))
          .filter((item) => item.name || item.role)
      : getSectionData(ctx).members || [];
    return { ok: true, data: saveSectionData(ctx, { members }) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
