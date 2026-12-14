export const NAV_DISPLAY_OPTIONS = [
  { value: 'both', label: 'Text + icon' },
  { value: 'icon', label: 'Icon only' },
  { value: 'text', label: 'Text only' }
];

const HEADER_LAYOUT_DISPLAY = {
  'header-classic': 'text',
  'header-centered': 'text',
  'header-split': 'both',
  'header-overlay': 'icon',
  'header-utility': 'both',
  'header-masthead': 'text'
};

export function normalizeNavDisplay(value, fallback = 'text') {
  const normalized = String(value || '').toLowerCase();
  if (normalized === 'both' || normalized === 'text+icon' || normalized === 'text-and-icon') return 'both';
  if (normalized === 'icon' || normalized === 'icon-only' || normalized === 'icons-only') return 'icon';
  if (normalized === 'text' || normalized === 'text-only') return 'text';
  return fallback;
}

export function getHeaderNavDisplayFallback(headerLayoutId) {
  return HEADER_LAYOUT_DISPLAY[headerLayoutId] || 'text';
}

export function isModuleNavVisible(config = {}) {
  if (typeof config.showInNav === 'boolean') return config.showInNav;
  return config.showInHeader !== false || config.showInFooter !== false;
}

export function getModuleNavDisplay(config = {}, target = 'header', headerLayoutId = null) {
  const fallback = target === 'footer' ? 'text' : getHeaderNavDisplayFallback(headerLayoutId);
  const value = target === 'footer' ? config.footerDisplay : config.headerDisplay;
  return normalizeNavDisplay(value, fallback);
}

export function isHomeNavVisible(baseConfig = {}) {
  return baseConfig.homeShowInNav !== false;
}

export function getHomeNavLabel(baseConfig = {}) {
  return String(baseConfig.homeNavLabel || '').trim() || 'Home';
}

export function getHomeNavDisplay(baseConfig = {}, target = 'header', headerLayoutId = null) {
  const fallback = target === 'footer' ? 'text' : getHeaderNavDisplayFallback(headerLayoutId);
  const value = target === 'footer' ? baseConfig.homeFooterDisplay : baseConfig.homeHeaderDisplay;
  return normalizeNavDisplay(value, fallback);
}
