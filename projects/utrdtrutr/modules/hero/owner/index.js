import { getSectionData, saveSectionData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const current = getSectionData(ctx);
    return {
      ok: true,
      data: saveSectionData(ctx, {
        primaryCtaLabel: body?.primaryCtaLabel !== undefined
          ? String(body.primaryCtaLabel || '').trim()
          : current.primaryCtaLabel || '',
        primaryCtaHref: body?.primaryCtaHref !== undefined
          ? String(body.primaryCtaHref || '').trim()
          : current.primaryCtaHref || ''
      })
    };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
