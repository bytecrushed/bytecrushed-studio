import { getSectionData, saveSectionData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const quotes = Array.isArray(body?.quotes)
      ? body.quotes
          .map((item) => ({
            quote: String(item?.quote || '').trim(),
            author: String(item?.author || '').trim(),
            role: String(item?.role || '').trim()
          }))
          .filter((item) => item.quote || item.author)
      : getSectionData(ctx).quotes || [];
    return { ok: true, data: saveSectionData(ctx, { quotes }) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
