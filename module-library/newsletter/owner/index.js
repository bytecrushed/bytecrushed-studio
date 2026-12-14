import { getSectionData, saveSectionData } from '../shared/service.js';

const TEXT_FIELDS = [
  'eyebrow',
  'heading',
  'description',
  'placeholder',
  'buttonLabel',
  'helpText',
  'privacyLabel',
  'privacyHref',
  'formAction',
  'successMessage'
];

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);

  if (req.method === 'POST' || req.method === 'PUT') {
    const patch = {};
    for (const key of TEXT_FIELDS) {
      if (body?.[key] !== undefined) patch[key] = String(body[key] || '').trim();
    }
    const current = getSectionData(ctx);
    patch.benefits = Array.isArray(body?.benefits)
      ? body.benefits.map((benefit) => String(benefit || '').trim()).filter(Boolean)
      : Array.isArray(current.benefits)
        ? current.benefits
        : [];
    return { ok: true, data: saveSectionData(ctx, patch) };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}
