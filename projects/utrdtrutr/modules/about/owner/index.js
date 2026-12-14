import { getAboutData, saveAboutData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getAboutData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const values = Array.isArray(body?.values)
      ? body.values
          .map((item) => ({
            title: String(item?.title || '').trim(),
            description: String(item?.description || '').trim()
          }))
          .filter((item) => item.title || item.description)
      : getAboutData(ctx).values || [];
    return { ok: true, data: saveAboutData(ctx, { values }) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
