export const MODULE_PAGE_ROUTES = {
  hero: { label: 'Hero', path: '/hero' },
  features: { label: 'Features', path: '/features' },
  text: { label: 'Text', path: '/text' },
  stats: { label: 'Stats', path: '/stats' },
  testimonials: { label: 'Testimonials', path: '/testimonials' },
  team: { label: 'Team', path: '/team' },
  pricing: { label: 'Pricing', path: '/pricing' },
  faq: { label: 'FAQ', path: '/faq' },
  cta: { label: 'CTA', path: '/cta' },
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

export const DEFAULT_HOME_MODULE_IDS = ['hero', 'features', 'text', 'stats', 'testimonials', 'team', 'pricing', 'faq', 'cta'];

export function isPageCapableModule(moduleId) {
  return Boolean(MODULE_PAGE_ROUTES[moduleId]);
}

export function getEffectiveModuleMode(moduleId, homepageConfig) {
  if (!MODULE_PAGE_ROUTES[moduleId]) return 'home';
  return (homepageConfig?.separatePages || []).includes(moduleId) ? 'separate' : 'home';
}
