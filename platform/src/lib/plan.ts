// Pure billing model. One builder plan plus staff-managed add-ons; custom projects are priced by staff.

export const SINGLE_PLAN_ID = 'studio';
export const SINGLE_PLAN_NAME = 'Bytecrushed Website';
export const KNOWN_ADDON_IDS = ['store', 'booking', 'events', 'blog', 'jobs'] as const;
export type AddonId = (typeof KNOWN_ADDON_IDS)[number];

export interface AddonPrice {
  id: string;
  name: string;
  buildGbp: number;
  monthlyGbp: number;
  buyoutGbp: number;
}

export interface PlanPricing {
  baseBuildGbp: number;
  baseMonthlyGbp: number;
  baseBuyoutGbp: number;
  emailStandardMonthlyGbp: number;
  emailProMonthlyGbp: number;
  addons: AddonPrice[];
}

export interface ProjectBilling {
  kind: 'builder' | 'custom';
  planName: string;
  monthlyGbp: number;
  buyoutGbp: number;
  /** false for a custom project staff have not priced yet. */
  configured: boolean;
  lines: Array<{ label: string; monthlyGbp: number; buyoutGbp: number }>;
  setupGbp: number;
  note: string;
}

export function normalizeAddonIds(input: unknown): AddonId[] {
  if (!Array.isArray(input)) return [];
  const out = new Set<AddonId>();
  for (const v of input) {
    if ((KNOWN_ADDON_IDS as readonly string[]).includes(String(v))) out.add(String(v) as AddonId);
  }
  return [...out];
}

export function computeBuilderBilling({
  addonIds,
  emailSeatsStandard = 0,
  emailSeatsPro = 0,
  pricing
}: {
  addonIds: unknown;
  emailSeatsStandard?: number;
  emailSeatsPro?: number;
  pricing: PlanPricing;
}): ProjectBilling {
  const ids = normalizeAddonIds(addonIds);
  const selected = pricing.addons.filter((a) => ids.includes(a.id as AddonId));
  const std = Math.max(0, Math.floor(Number(emailSeatsStandard) || 0));
  const pro = Math.max(0, Math.floor(Number(emailSeatsPro) || 0));

  const lines = [
    { label: SINGLE_PLAN_NAME, monthlyGbp: pricing.baseMonthlyGbp, buyoutGbp: pricing.baseBuyoutGbp },
    ...selected.map((a) => ({ label: a.name, monthlyGbp: a.monthlyGbp, buyoutGbp: a.buyoutGbp }))
  ];
  if (std) lines.push({ label: `Standard mailbox x${std}`, monthlyGbp: std * pricing.emailStandardMonthlyGbp, buyoutGbp: 0 });
  if (pro) lines.push({ label: `Pro mailbox x${pro}`, monthlyGbp: pro * pricing.emailProMonthlyGbp, buyoutGbp: 0 });

  return {
    kind: 'builder',
    planName: SINGLE_PLAN_NAME,
    monthlyGbp: lines.reduce((s, l) => s + l.monthlyGbp, 0),
    buyoutGbp: lines.reduce((s, l) => s + l.buyoutGbp, 0),
    configured: true,
    lines,
    setupGbp: pricing.baseBuildGbp + selected.reduce((s, a) => s + a.buildGbp, 0),
    note: ''
  };
}

const penceToGbp = (p: number | null | undefined) => (p == null ? 0 : Math.round(p) / 100);

export function computeCustomBilling(input: {
  monthlyPence?: number | null;
  setupPence?: number | null;
  buyoutPence?: number | null;
  note?: string | null;
  emailMonthlyGbp?: number;
}): ProjectBilling {
  const monthlyGbp = penceToGbp(input.monthlyPence);
  const lines = [{ label: 'Custom project', monthlyGbp, buyoutGbp: penceToGbp(input.buyoutPence) }];
  if (input.emailMonthlyGbp) lines.push({ label: 'Business email', monthlyGbp: input.emailMonthlyGbp, buyoutGbp: 0 });
  return {
    kind: 'custom',
    planName: 'Custom plan',
    monthlyGbp: monthlyGbp + (input.emailMonthlyGbp || 0),
    buyoutGbp: penceToGbp(input.buyoutPence),
    configured: input.monthlyPence != null,
    lines,
    setupGbp: penceToGbp(input.setupPence),
    note: input.note || ''
  };
}

/** Legacy `sites.plan_tier` value, kept in sync so older code paths still read something sensible. */
export function derivePlanTier(addonIds: unknown): 'essential' | 'professional' | 'commerce' {
  const ids = normalizeAddonIds(addonIds);
  if (ids.includes('store')) return 'commerce';
  return ids.length ? 'professional' : 'essential';
}

/** Whole pounds to pence for admin input; rejects negatives and non-numbers. */
export function poundsToPence(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 1_000_000) return NaN;
  return Math.round(n * 100);
}
