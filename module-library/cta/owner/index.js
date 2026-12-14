import { getSectionData, saveSectionData } from '../shared/service.js';

const TEXT_FIELDS = [
  'eyebrow',
  'heading',
  'description',
  'primaryCtaLabel',
  'primaryCtaHref',
  'secondaryCtaLabel',
  'secondaryCtaHref'
];

const IMAGE_FIELDS = ['bannerImage', 'backgroundImage'];

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);

  if (req.method === 'POST' || req.method === 'PUT') {
    const patch = {};
    for (const key of TEXT_FIELDS) {
      if (body?.[key] !== undefined) patch[key] = String(body[key] || '').trim();
    }
    for (const key of IMAGE_FIELDS) {
      if (body?.[key] !== undefined) {
        patch[key] = {
          url: String(body[key]?.url || '').trim(),
          alt: String(body[key]?.alt || '').trim()
        };
      }
    }
    return { ok: true, data: saveSectionData(ctx, patch) };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}
