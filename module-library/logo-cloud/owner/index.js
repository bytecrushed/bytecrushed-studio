import { getSectionData, saveSectionData } from '../shared/service.js';

const TEXT_FIELDS = ['eyebrow', 'heading', 'description'];

function normalizeLogo(logo) {
  return {
    name: String(logo?.name || '').trim(),
    href: String(logo?.href || '').trim(),
    image: {
      url: String(logo?.image?.url || '').trim(),
      alt: String(logo?.image?.alt || '').trim()
    }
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
    patch.logos = Array.isArray(body?.logos)
      ? body.logos.map(normalizeLogo).filter((logo) => logo.name || logo.image.url)
      : Array.isArray(current.logos)
        ? current.logos
        : [];
    return { ok: true, data: saveSectionData(ctx, patch) };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}
