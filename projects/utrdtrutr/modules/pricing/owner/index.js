import { getSectionData, saveSectionData } from '../shared/service.js';

export function handleApi({ req, body, ctx }) {
  if (req.method === 'GET') return getSectionData(ctx);
  if (req.method === 'POST' || req.method === 'PUT') {
    const tiers = Array.isArray(body?.tiers)
      ? body.tiers
          .map((tier) => ({
            name: String(tier?.name || '').trim(),
            price: String(tier?.price || '').trim(),
            period: String(tier?.period || '').trim(),
            description: String(tier?.description || '').trim(),
            features: Array.isArray(tier?.features)
              ? tier.features.map((f) => String(f || '').trim()).filter(Boolean)
              : [],
            featured: Boolean(tier?.featured),
            ctaLabel: String(tier?.ctaLabel || '').trim(),
            ctaHref: String(tier?.ctaHref || '').trim()
          }))
          .filter((tier) => tier.name || tier.price)
      : getSectionData(ctx).tiers || [];
    return { ok: true, data: saveSectionData(ctx, { tiers }) };
  }
  return { status: 405, data: { error: 'Method not allowed' } };
}
