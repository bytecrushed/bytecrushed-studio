import { getSectionData, saveSectionData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const items = Array.isArray(body?.items)
      ? body.items
          .map((item) => ({
            question: String(item?.question || '').trim(),
            answer: String(item?.answer || '').trim()
          }))
          .filter((item) => item.question || item.answer)
      : getSectionData(ctx).items || [];
    return { ok: true, data: saveSectionData(ctx, { items }) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
