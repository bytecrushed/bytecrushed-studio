import { getSectionData, saveSectionData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const metrics = Array.isArray(body?.metrics)
      ? body.metrics
          .map((item) => ({
            value: String(item?.value || '').trim(),
            label: String(item?.label || '').trim()
          }))
          .filter((item) => item.value || item.label)
      : getSectionData(ctx).metrics || [];
    return { ok: true, data: saveSectionData(ctx, { metrics }) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
