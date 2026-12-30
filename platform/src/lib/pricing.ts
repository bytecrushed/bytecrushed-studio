export const BASE_BUILD_GBP = 149;
export const BASE_MONTHLY_GBP = 49;
export const BASE_BUYOUT_GBP = 395;

export const EMAIL_STANDARD_MONTHLY_GBP = 4;
export const EMAIL_PRO_MONTHLY_GBP = 8;

export type EmailTierId = 'standard' | 'pro';

export const EMAIL_TIERS: Record<
  EmailTierId,
  { id: EmailTierId; name: string; storageLabel: string; quotaMb: number; monthlyGbp: number }
> = {
  standard: {
    id: 'standard',
    name: 'Standard Mailbox',
    storageLabel: '10 GB',
    quotaMb: 10240,
    monthlyGbp: EMAIL_STANDARD_MONTHLY_GBP
  },
  pro: {
    id: 'pro',
    name: 'Pro Mailbox',
    storageLabel: '50 GB',
    quotaMb: 51200,
    monthlyGbp: EMAIL_PRO_MONTHLY_GBP
  }
};

export type AddonModuleId = 'store' | 'booking' | 'events' | 'blog' | 'jobs';
export type IndustryId = 'trade' | 'shop' | 'salon' | 'cafe' | 'agency';

export interface AddonModuleConfig {
  id: AddonModuleId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  buildGbp: number;
  monthlyGbp: number;
  buyoutGbp: number;
  popular?: boolean;
}

export const INCLUDED_ESSENTIALS = [
  'Custom multi-page website (Home, About, Services & Contact)',
  'Photo gallery, customer reviews & FAQ sections',
  'Full bytecrushed workspace to edit text, photos & enquiries anytime',
  'Mobile app access included (iOS & Android coming soon)',
  'UK privacy, terms & cookie compliance built in',
  'Managed UK hosting, security & daily backups handled for you'
];

export const ADDON_MODULES: AddonModuleConfig[] = [
  {
    id: 'store',
    name: 'Online Shop & Customer Accounts',
    shortName: 'Online Shop',
    tagline: 'Sell products online with zero commission fees',
    description:
      'Product catalogue, basket, card checkout, UK delivery or Click & Collect, discount codes, and customer order tracking.',
    buildGbp: 199,
    monthlyGbp: 25,
    buyoutGbp: 250,
    popular: true
  },
  {
    id: 'booking',
    name: 'Appointments & Online Booking',
    shortName: 'Bookings',
    tagline: 'Let customers pick a service, date & time',
    description:
      'Service menu with durations and prices, quick time slots, and instant booking management in bytecrushed workspace.',
    buildGbp: 49,
    monthlyGbp: 10,
    buyoutGbp: 75
  },
  {
    id: 'events',
    name: 'Events & Seat Reservations',
    shortName: 'Events & RSVP',
    tagline: 'Promote workshops, classes & open days',
    description:
      'Event calendar with live seat availability bars, guest sign-ups, and attendee lists in bytecrushed workspace.',
    buildGbp: 39,
    monthlyGbp: 8,
    buyoutGbp: 75
  },
  {
    id: 'blog',
    name: 'Blog & News Journal',
    shortName: 'Blog & News',
    tagline: 'Share guides, updates & seasonal stories',
    description:
      'Publish articles from your phone or laptop with category filters and a distraction-free reader view.',
    buildGbp: 29,
    monthlyGbp: 5,
    buyoutGbp: 75
  },
  {
    id: 'jobs',
    name: 'Careers & Job Applications',
    shortName: 'Careers',
    tagline: 'Hire directly through your own website',
    description:
      'List open roles with salaries and collect candidate applications straight into bytecrushed workspace.',
    buildGbp: 29,
    monthlyGbp: 5,
    buyoutGbp: 75
  }
];

export const INDUSTRY_OPTIONS: Array<{
  id: IndustryId;
  label: string;
  description: string;
  defaultPreset: string;
  suggestedModules: AddonModuleId[];
}> = [
  {
    id: 'trade',
    label: 'Trades, Builders & Local Services',
    description: 'Joiners, electricians, plumbers, landscapers, and local specialists.',
    defaultPreset: 'swiss-minimal',
    suggestedModules: []
  },
  {
    id: 'shop',
    label: 'Online Shop & Retail Brand',
    description: 'Independent retailers, roasters, makers, and local shops selling online.',
    defaultPreset: 'boutique-retail',
    suggestedModules: ['store', 'blog']
  },
  {
    id: 'salon',
    label: 'Salon, Clinic & Wellness Studio',
    description: 'Hair & beauty salons, barbers, spas, therapists, and coaches.',
    defaultPreset: 'luxury-editorial',
    suggestedModules: ['booking']
  },
  {
    id: 'cafe',
    label: 'Cafe, Bakery & Hospitality',
    description: 'Cafes, bakeries, restaurants, farm shops, and venues hosting events.',
    defaultPreset: 'warm-organic',
    suggestedModules: ['store', 'events']
  },
  {
    id: 'agency',
    label: 'Studio, Consultancy & Professional',
    description: 'Architects, accountants, agencies, consultants, and B2B teams.',
    defaultPreset: 'dark-studio',
    suggestedModules: ['blog', 'jobs']
  }
];

export const STYLE_VIBES: Array<{
  id: string;
  name: string;
  tagline: string;
  swatches: [string, string, string];
}> = [
  {
    id: 'swiss-minimal',
    name: 'Clean & Modern',
    tagline: 'Crisp white space, structured grids, and effortless clarity.',
    swatches: ['#ffffff', '#111827', '#2563eb']
  },
  {
    id: 'warm-organic',
    name: 'Warm & Natural',
    tagline: 'Soft cream tones and welcoming, handcrafted warmth.',
    swatches: ['#faf6f0', '#2c2520', '#9a5b32']
  },
  {
    id: 'luxury-editorial',
    name: 'Luxury Magazine',
    tagline: 'Refined serif headings, generous pacing, and calm elegance.',
    swatches: ['#f9f7f4', '#1c1917', '#8c6d46']
  },
  {
    id: 'boutique-retail',
    name: 'Boutique Retail',
    tagline: 'Image-first storefront styling built to showcase products.',
    swatches: ['#ffffff', '#171717', '#3404d1']
  },
  {
    id: 'modern-saas',
    name: 'Crisp Studio',
    tagline: 'Sharp contemporary cards with confident colour contrast.',
    swatches: ['#f8fafc', '#0f172a', '#4f46e5']
  },
  {
    id: 'dark-studio',
    name: 'Sleek Dark',
    tagline: 'High-contrast dark canvas that makes photography pop.',
    swatches: ['#0c0d12', '#f4f4f8', '#a894ff']
  },
  {
    id: 'bold-brutalist',
    name: 'Bold & Statement',
    tagline: 'Unapologetic borders, punchy type, and unmistakable personality.',
    swatches: ['#fffdf5', '#111111', '#e11d48']
  }
];

export interface QuoteBreakdown {
  planTier: 'essential' | 'professional' | 'commerce';
  planLabel: 'Essential' | 'Professional';
  baseBuildGbp: number;
  baseMonthlyGbp: number;
  addonsBuildGbp: number;
  addonsMonthlyGbp: number;
  emailSeatsStandard: number;
  emailSeatsPro: number;
  emailMonthlyGbp: number;
  buildPriceGbp: number;
  monthlyPriceGbp: number;
  firstMonthGbp: number;
  dueTodayGbp: number;
  buyoutPriceGbp: number;
  hasCustomRequest: boolean;
  selectedAddons: AddonModuleConfig[];
}

export interface PricingConfig {
  baseBuildGbp: number;
  baseMonthlyGbp: number;
  baseBuyoutGbp: number;
  addons: AddonModuleConfig[];
}

export function calculateQuote({
  selectedModules = [],
  customRequest = '',
  pricing,
  emailSeatsStandard = 0,
  emailSeatsPro = 0
}: {
  selectedModules?: string[];
  customRequest?: string;
  pricing?: PricingConfig;
  emailSeatsStandard?: number;
  emailSeatsPro?: number;
}): QuoteBreakdown {
  const baseBuildGbp = pricing?.baseBuildGbp ?? BASE_BUILD_GBP;
  const baseMonthlyGbp = pricing?.baseMonthlyGbp ?? BASE_MONTHLY_GBP;
  const baseBuyoutGbp = pricing?.baseBuyoutGbp ?? BASE_BUYOUT_GBP;
  const catalog = pricing?.addons ?? ADDON_MODULES;

  const uniqueIds = Array.from(new Set(selectedModules));
  const selectedAddons = catalog.filter((m) => uniqueIds.includes(m.id));
  const addonsBuildGbp = selectedAddons.reduce((sum, m) => sum + m.buildGbp, 0);
  const addonsMonthlyGbp = selectedAddons.reduce((sum, m) => sum + m.monthlyGbp, 0);
  const addonsBuyoutGbp = selectedAddons.reduce((sum, m) => sum + m.buyoutGbp, 0);

  const safeStd = Math.max(0, Math.floor(Number(emailSeatsStandard) || 0));
  const safePro = Math.max(0, Math.floor(Number(emailSeatsPro) || 0));
  const emailMonthlyGbp = safeStd * EMAIL_STANDARD_MONTHLY_GBP + safePro * EMAIL_PRO_MONTHLY_GBP;

  const buildPriceGbp = baseBuildGbp + addonsBuildGbp;
  const monthlyPriceGbp = baseMonthlyGbp + addonsMonthlyGbp + emailMonthlyGbp;
  const firstMonthGbp = monthlyPriceGbp;
  const dueTodayGbp = buildPriceGbp + firstMonthGbp;
  const buyoutPriceGbp = baseBuyoutGbp + addonsBuyoutGbp;

  const hasCustomRequest = Boolean(customRequest && customRequest.trim().length > 0);
  const hasStore = selectedAddons.some((m) => m.id === 'store');
  const isProfessional = selectedAddons.length > 0 || hasCustomRequest;

  const planTier: 'essential' | 'professional' | 'commerce' = hasStore
    ? 'commerce'
    : isProfessional
      ? 'professional'
      : 'essential';

  return {
    planTier,
    planLabel: isProfessional ? 'Professional' : 'Essential',
    baseBuildGbp,
    baseMonthlyGbp,
    addonsBuildGbp,
    addonsMonthlyGbp,
    emailSeatsStandard: safeStd,
    emailSeatsPro: safePro,
    emailMonthlyGbp,
    buildPriceGbp,
    monthlyPriceGbp,
    firstMonthGbp,
    dueTodayGbp,
    buyoutPriceGbp,
    hasCustomRequest,
    selectedAddons
  };
}

