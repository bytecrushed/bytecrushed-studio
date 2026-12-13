export const MODULE_PAGE_ROUTES = {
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

export function isPageCapableModule(moduleId) {
  return Boolean(MODULE_PAGE_ROUTES[moduleId]);
}

export function getEffectiveModuleMode(moduleId, homepageConfig) {
  if (!MODULE_PAGE_ROUTES[moduleId]) return 'home';
  const mode = homepageConfig?.mode || 'multi-page';
  if (mode === 'single-page') return 'home';
  if (mode === 'custom') {
    return (homepageConfig?.separatePages || []).includes(moduleId) ? 'separate' : 'home';
  }
  return 'separate';
}
