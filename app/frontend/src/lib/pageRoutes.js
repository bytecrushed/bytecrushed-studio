export const MODULE_PAGE_ROUTES = {
  hero: { label: 'Hero', path: '/hero' },
  features: { label: 'Features', path: '/features' },
  stats: { label: 'Stats', path: '/stats' },
  testimonials: { label: 'Testimonials', path: '/testimonials' },
  team: { label: 'Team', path: '/team' },
  pricing: { label: 'Pricing', path: '/pricing' },
  faq: { label: 'FAQ', path: '/faq' },
  about: { label: 'About', path: '/about' },
  contact: { label: 'Contact', path: '/contact' },
  blog: { label: 'Blog', path: '/blog' },
  gallery: { label: 'Gallery', path: '/gallery' },
  booking: { label: 'Book', path: '/book' },
  store: { label: 'Shop', path: '/shop' },
  events: { label: 'Events', path: '/events' },
  quotes: { label: 'Quotes', path: '/quotes' },
  jobs: { label: 'Careers', path: '/careers' },
  login: { label: 'Account', path: '/login' }
};

export const DEFAULT_HOME_MODULE_IDS = ['hero', 'features', 'stats', 'testimonials', 'team', 'pricing', 'faq'];

export function getModuleDisplayName(moduleId, fallbackName = '', config = {}) {
  const customLabel = typeof config?.navLabel === 'string' ? config.navLabel.trim() : '';
  return customLabel || MODULE_PAGE_ROUTES[moduleId]?.label || fallbackName || moduleId;
}

export function isPageCapableModule(moduleId) {
  return Boolean(MODULE_PAGE_ROUTES[moduleId]);
}

export function getEffectiveModuleMode(moduleId, homepageConfig) {
  if (!MODULE_PAGE_ROUTES[moduleId]) return 'home';
  return (homepageConfig?.separatePages || []).includes(moduleId) ? 'separate' : 'home';
}
