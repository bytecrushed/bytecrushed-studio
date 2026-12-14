import { getSectionData, saveSectionData } from '../shared/service.js';

const TEXT_FIELDS = ['heading', 'text', 'linkLabel', 'linkHref', 'tone'];

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);

  if (req.method === 'POST' || req.method === 'PUT') {
    const patch = {};
    for (const key of TEXT_FIELDS) {
      if (body?.[key] !== undefined) patch[key] = String(body[key] || '').trim();
    }
    if (body?.dismissible !== undefined) patch.dismissible = Boolean(body.dismissible);
    return { ok: true, data: saveSectionData(ctx, patch) };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}
