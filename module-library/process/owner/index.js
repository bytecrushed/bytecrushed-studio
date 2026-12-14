import { getSectionData, saveSectionData } from '../shared/service.js';

const TEXT_FIELDS = ['eyebrow', 'heading', 'description'];

function normalizeStep(step) {
  return {
    title: String(step?.title || '').trim(),
    description: String(step?.description || '').trim(),
    meta: String(step?.meta || '').trim()
  };
}

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);

  if (req.method === 'POST' || req.method === 'PUT') {
    const patch = {};
    for (const key of TEXT_FIELDS) {
      if (body?.[key] !== undefined) patch[key] = String(body[key] || '').trim();
    }
    const current = getSectionData(ctx);
    patch.steps = Array.isArray(body?.steps)
      ? body.steps.map(normalizeStep).filter((step) => step.title || step.description)
      : Array.isArray(current.steps)
        ? current.steps
        : [];
    return { ok: true, data: saveSectionData(ctx, patch) };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}
