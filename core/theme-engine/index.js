import path from 'node:path';
import { CONFIG_DIR, readJson, writeJson } from '../configuration/index.js';
import { DEFAULT_THEME_SEEDS, generateThemeColors } from './colors.js';

export { DEFAULT_THEME_SEEDS, generateThemeColors } from './colors.js';

const THEMES_FILE = path.join(CONFIG_DIR, 'themes.json');
const PALETTES_FILE = path.join(CONFIG_DIR, 'palettes.json');
const STUDIO_THEME_FILE = path.join(CONFIG_DIR, 'studio-theme.json');
export const DEFAULT_THEME_PALETTE = {
  light: {
    background: '0 0% 100%',
    foreground: '0 0% 9%',
    card: '0 0% 100%',
    'card-foreground': '0 0% 9%',
    popover: '0 0% 100%',
    'popover-foreground': '0 0% 9%',
    primary: '0 0% 12%',
    'primary-foreground': '0 0% 98%',
    secondary: '0 0% 95%',
    'secondary-foreground': '0 0% 12%',
    muted: '0 0% 95%',
    'muted-foreground': '0 0% 43%',
    accent: '0 0% 92%',
    'accent-foreground': '0 0% 10%',
    destructive: '0 0% 25%',
    'destructive-foreground': '0 0% 98%',
    border: '0 0% 89%',
    input: '0 0% 89%',
    ring: '0 0% 35%'
  },
  dark: {
    background: '0 0% 7%',
    foreground: '0 0% 95%',
    card: '0 0% 10%',
    'card-foreground': '0 0% 95%',
    popover: '0 0% 10%',
    'popover-foreground': '0 0% 95%',
    primary: '0 0% 92%',
    'primary-foreground': '0 0% 9%',
    secondary: '0 0% 15%',
    'secondary-foreground': '0 0% 92%',
    muted: '0 0% 15%',
    'muted-foreground': '0 0% 65%',
    accent: '0 0% 19%',
    'accent-foreground': '0 0% 95%',
    destructive: '0 0% 35%',
    'destructive-foreground': '0 0% 98%',
    border: '0 0% 20%',
    input: '0 0% 20%',
    ring: '0 0% 65%'
  }
};
const DEFAULT_STUDIO_THEME = {
  foundationStyleId: 'minimal',
  typeStyleId: 'editorial-contrast',
  mode: 'light',
  accents: DEFAULT_THEME_SEEDS.accents,
  backgrounds: DEFAULT_THEME_SEEDS.backgrounds,
  light: DEFAULT_THEME_PALETTE.light,
  dark: DEFAULT_THEME_PALETTE.dark,
  tokens: { radius: '1.6rem', thinLines: true }
};

export function getThemesConfig() {
  return readJson(THEMES_FILE, {
    activeThemeId: 'bytecrushed-default',
    activeMode: 'light',
    themes: {}
  });
}

export function saveThemesConfig(config) {
  writeJson(THEMES_FILE, config);
  return config;
}

export function getTheme(themeId) {
  const config = getThemesConfig();
  return config.themes[themeId] || config.themes[config.activeThemeId] || Object.values(config.themes)[0] || null;
}

export function setActiveTheme(themeId, mode) {
  const config = getThemesConfig();
  if (themeId && config.themes[themeId]) {
    config.activeThemeId = themeId;
  }
  if (mode === 'light' || mode === 'dark') {
    config.activeMode = mode;
  }
  return saveThemesConfig(config);
}

export function getStudioThemeConfig() {
  const stored = readJson(STUDIO_THEME_FILE, null);
  if (!stored || typeof stored !== 'object') {
    writeJson(STUDIO_THEME_FILE, DEFAULT_STUDIO_THEME);
    return structuredClone(DEFAULT_STUDIO_THEME);
  }
  const legacyPalette = stored.paletteId ? getPalette(stored.paletteId) : null;
  const foundationStyleId = stored.foundationStyleId || DEFAULT_STUDIO_THEME.foundationStyleId;
  const accents = Array.isArray(stored.accents) && stored.accents.length
    ? stored.accents
    : DEFAULT_THEME_SEEDS.accents;
  const backgrounds = Array.isArray(stored.backgrounds) && stored.backgrounds.length
    ? stored.backgrounds
    : DEFAULT_THEME_SEEDS.backgrounds;
  const generated = generateThemeColors({
    accents,
    backgrounds,
    foundation: getFoundationStyle(foundationStyleId)
  });
  return {
    foundationStyleId,
    typeStyleId: stored.typeStyleId || DEFAULT_STUDIO_THEME.typeStyleId,
    mode: stored.mode === 'dark' ? 'dark' : 'light',
    accents,
    backgrounds,
    light: stored.light || legacyPalette?.light || generated.light,
    dark: stored.dark || legacyPalette?.dark || generated.dark,
    tokens: { ...DEFAULT_STUDIO_THEME.tokens, ...(stored.tokens || {}) }
  };
}

export function saveStudioThemeConfig(updates = {}) {
  const current = getStudioThemeConfig();
  const foundationStyleId = updates.foundationStyleId || current.foundationStyleId;
  const accents = Array.isArray(updates.accents) ? updates.accents : current.accents;
  const backgrounds = Array.isArray(updates.backgrounds)
    ? updates.backgrounds
    : current.backgrounds;
  const generated = generateThemeColors({
    accents,
    backgrounds,
    foundation: getFoundationStyle(foundationStyleId)
  });
  const next = {
    foundationStyleId,
    typeStyleId: updates.typeStyleId || current.typeStyleId,
    mode:
      updates.mode === 'light' || updates.mode === 'dark' ? updates.mode : current.mode,
    accents,
    backgrounds,
    light: generated.light,
    dark: generated.dark,
    tokens: {
      ...current.tokens,
      ...(updates.tokens && typeof updates.tokens === 'object' ? updates.tokens : {})
    }
  };
  writeJson(STUDIO_THEME_FILE, next);
  return next;
}

export function buildStudioThemeCss(config = getStudioThemeConfig()) {
  const palette = { light: config.light, dark: config.dark };
  const foundation = getFoundationStyle(config.foundationStyleId);
  const type = getTypeStyle(config.typeStyleId);
  const themeCss = generateCssFromTheme(
    { id: 'studio-theme', tokens: config.tokens || {} },
    palette
  );
  const designCss = generateDesignCss(foundation, type);
  const imports = (designCss.match(/@import[^\n]+\n?/g) || []).join('\n');
  const designRest = designCss.replace(/@import[^\n]+\n?/g, '');
  return `${imports}\n${themeCss}\n${designRest}\n:root {\n  --font-sans: var(--font-body);\n}\nhtml[data-studio-thin-lines="off"] *:not(input):not(textarea):not(select):not(button) {\n  border-color: transparent !important;\n}`;
}

/**
 * A theme is a complete design bundle: colour palette + foundation style +
 * typography preset + default display mode. Website builders only ever select
 * a theme; foundation and typography are resolved from it.
 */
export function resolveThemeDesign(themeId, { foundationStyleId = null, typeStyleId = null } = {}) {
  const theme = getTheme(themeId || undefined);
  const resolvedFoundationId =
    foundationStyleId || theme?.foundationStyleId || DEFAULT_FOUNDATION_STYLE_ID;
  const resolvedTypeStyleId =
    typeStyleId || theme?.typeStyleId || DEFAULT_TYPE_STYLE_ID;
  return {
    theme,
    foundationStyle: getFoundationStyle(resolvedFoundationId),
    typeStyle: getTypeStyle(resolvedTypeStyleId),
    mode: theme?.defaultMode === 'dark' ? 'dark' : 'light'
  };
}

export function upsertTheme(theme) {
  if (!theme || !theme.id || !theme.name) {
    throw new Error('Theme must include id and name');
  }
  const config = getThemesConfig();
  const existing = config.themes[theme.id] || {};
  config.themes[theme.id] = {
    ...existing,
    ...theme,
    foundationStyleId: theme.foundationStyleId ?? existing.foundationStyleId ?? DEFAULT_FOUNDATION_STYLE_ID,
    typeStyleId: theme.typeStyleId ?? existing.typeStyleId ?? DEFAULT_TYPE_STYLE_ID,
    defaultMode: (theme.defaultMode ?? existing.defaultMode) === 'dark' ? 'dark' : 'light',
    tokens: { ...(existing.tokens || {}), ...(theme.tokens || {}) },
    light: { ...(existing.light || {}), ...(theme.light || {}) },
    dark: { ...(existing.dark || {}), ...(theme.dark || {}) }
  };
  return saveThemesConfig(config);
}

export function deleteTheme(themeId) {
  const config = getThemesConfig();
  const target = config.themes[themeId];
  if (!target) {
    throw new Error(`Theme "${themeId}" not found`);
  }
  if (target.builtIn) {
    throw new Error(`Cannot delete built-in theme "${themeId}"`);
  }
  delete config.themes[themeId];
  if (config.activeThemeId === themeId) {
    config.activeThemeId = 'bytecrushed-default';
  }
  return saveThemesConfig(config);
}

export function getPalettesConfig() {
  return readJson(PALETTES_FILE, {
    activePaletteId: 'bytecrushed-default',
    palettes: {}
  });
}

export function savePalettesConfig(config) {
  writeJson(PALETTES_FILE, config);
  return config;
}

export function getPalette(paletteId) {
  const config = getPalettesConfig();
  return (
    config.palettes?.[paletteId] ||
    config.palettes?.[config.activePaletteId] ||
    Object.values(config.palettes || {})[0] ||
    DEFAULT_THEME_PALETTE
  );
}

export function upsertPalette(palette) {
  if (!palette?.id || !palette?.name) throw new Error('Palette must include id and name');
  const config = getPalettesConfig();
  const existing = config.palettes?.[palette.id] || {};
  config.palettes = config.palettes || {};
  config.palettes[palette.id] = {
    ...existing,
    ...palette,
    light: { ...(existing.light || {}), ...(palette.light || {}) },
    dark: { ...(existing.dark || {}), ...(palette.dark || {}) }
  };
  return savePalettesConfig(config);
}

export function deletePalette(paletteId) {
  const config = getPalettesConfig();
  if (!config.palettes?.[paletteId]) throw new Error(`Palette "${paletteId}" not found`);
  if (paletteId === 'bytecrushed-default') throw new Error('Cannot delete the default palette');
  delete config.palettes[paletteId];
  const fallbackId = config.palettes['bytecrushed-default'] ? 'bytecrushed-default' : Object.keys(config.palettes)[0] || null;
  if (config.activePaletteId === paletteId) config.activePaletteId = fallbackId;
  savePalettesConfig(config);

  // Keep themes valid by pointing any theme using the deleted palette at the fallback.
  const themeConfig = getThemesConfig();
  let changed = false;
  for (const theme of Object.values(themeConfig.themes || {})) {
    if (theme.paletteId === paletteId) {
      theme.paletteId = fallbackId;
      changed = true;
    }
  }
  if (changed) saveThemesConfig(themeConfig);
  return config;
}

export function setActivePalette(paletteId) {
  const config = getPalettesConfig();
  if (paletteId && config.palettes?.[paletteId]) config.activePaletteId = paletteId;
  return savePalettesConfig(config);
}

export function generateCssFromTheme(theme, paletteOverride = null) {
  if (!theme) return '';
  const palette = paletteOverride || (theme.paletteId ? getPalette(theme.paletteId) : null) || theme;
  const tokens = theme.tokens || {};
  const lightVars = Object.entries(palette.light || {})
    .map(([k, v]) => `  --${k}: ${v};`)
    .join('\n');
  const darkVars = Object.entries(palette.dark || {})
    .map(([k, v]) => `  --${k}: ${v};`)
    .join('\n');

  return `:root {
${lightVars}
  --radius: ${tokens.radius || '0.5rem'};
  --font-sans: ${tokens.fontSans || 'Inter, system-ui, sans-serif'};
  --font-mono: ${tokens.fontMono || 'monospace'};
  --shadow-sm: ${tokens.shadowSm || '0 1px 2px 0 rgb(0 0 0 / 0.05)'};
  --shadow-md: ${tokens.shadowMd || '0 4px 6px -1px rgb(0 0 0 / 0.1)'};
  --shadow-lg: ${tokens.shadowLg || '0 10px 15px -3px rgb(0 0 0 / 0.1)'};
}

.dark {
${darkVars}
}

@media (prefers-color-scheme: dark) {
  html[data-theme-mode="auto"] {
${darkVars}
  }
}
`;
}

// ---------------------------------------------------------------------------
// Design styles: foundation (non-colour, non-typography) + typography
// ---------------------------------------------------------------------------

const FOUNDATION_STYLES_FILE = path.join(CONFIG_DIR, 'foundation-styles.json');
const TYPE_STYLES_FILE = path.join(CONFIG_DIR, 'type-styles.json');
const EFFECT_STYLES_FILE = path.join(CONFIG_DIR, 'effect-styles.json');

const DEFAULT_FOUNDATION_STYLE_ID = 'minimal';
const DEFAULT_TYPE_STYLE_ID = 'editorial-contrast';
const DEFAULT_EFFECT_STYLE_ID = 'default';

export function getFoundationStylesConfig() {
  return readJson(FOUNDATION_STYLES_FILE, {
    activeFoundationStyleId: DEFAULT_FOUNDATION_STYLE_ID,
    foundationStyles: {}
  });
}

export function saveFoundationStylesConfig(config) {
  writeJson(FOUNDATION_STYLES_FILE, config);
  return config;
}

export function getFoundationStyle(styleId) {
  const config = getFoundationStylesConfig();
  return (
    config.foundationStyles?.[styleId] ||
    config.foundationStyles?.[config.activeFoundationStyleId] ||
    Object.values(config.foundationStyles || {})[0] ||
    null
  );
}

export function upsertFoundationStyle(style) {
  if (!style?.id || !style?.name) throw new Error('Foundation style must include id and name');
  const config = getFoundationStylesConfig();
  const existing = config.foundationStyles?.[style.id] || {};
  config.foundationStyles = config.foundationStyles || {};
  const next = {
    ...existing,
    ...style,
    geometry: { ...(existing.geometry || {}), ...(style.geometry || {}) },
    spacing: { ...(existing.spacing || {}), ...(style.spacing || {}) },
    surface: { ...(existing.surface || {}), ...(style.surface || {}) },
    imagery: { ...(existing.imagery || {}), ...(style.imagery || {}) },
    components: { ...(existing.components || {}), ...(style.components || {}) },
    motion: { ...(existing.motion || {}), ...(style.motion || {}) }
  };
  delete next.shell;
  config.foundationStyles[style.id] = next;
  return saveFoundationStylesConfig(config);
}

export function deleteFoundationStyle(styleId) {
  const config = getFoundationStylesConfig();
  const target = config.foundationStyles?.[styleId];
  if (!target) throw new Error(`Foundation style "${styleId}" not found`);
  if (target.builtIn) throw new Error(`Cannot delete built-in foundation style "${styleId}"`);
  delete config.foundationStyles[styleId];
  if (config.activeFoundationStyleId === styleId) config.activeFoundationStyleId = DEFAULT_FOUNDATION_STYLE_ID;
  return saveFoundationStylesConfig(config);
}

export function setActiveFoundationStyle(styleId) {
  const config = getFoundationStylesConfig();
  if (styleId && config.foundationStyles?.[styleId]) config.activeFoundationStyleId = styleId;
  return saveFoundationStylesConfig(config);
}

export function getTypeStylesConfig() {
  return readJson(TYPE_STYLES_FILE, {
    activeTypeStyleId: DEFAULT_TYPE_STYLE_ID,
    typeStyles: {}
  });
}

export function saveTypeStylesConfig(config) {
  writeJson(TYPE_STYLES_FILE, config);
  return config;
}

export function getTypeStyle(styleId) {
  const config = getTypeStylesConfig();
  return (
    config.typeStyles?.[styleId] ||
    config.typeStyles?.[config.activeTypeStyleId] ||
    Object.values(config.typeStyles || {})[0] ||
    null
  );
}

export function upsertTypeStyle(style) {
  if (!style?.id || !style?.name) throw new Error('Type style must include id and name');
  const config = getTypeStylesConfig();
  const existing = config.typeStyles?.[style.id] || {};
  config.typeStyles = config.typeStyles || {};
  config.typeStyles[style.id] = {
    ...existing,
    ...style,
    roles: { ...(existing.roles || {}), ...(style.roles || {}) },
    spacing: { ...(existing.spacing || {}), ...(style.spacing || {}) }
  };
  return saveTypeStylesConfig(config);
}

export function deleteTypeStyle(styleId) {
  const config = getTypeStylesConfig();
  const target = config.typeStyles?.[styleId];
  if (!target) throw new Error(`Type style "${styleId}" not found`);
  if (target.builtIn) throw new Error(`Cannot delete built-in type style "${styleId}"`);
  delete config.typeStyles[styleId];
  if (config.activeTypeStyleId === styleId) config.activeTypeStyleId = DEFAULT_TYPE_STYLE_ID;
  return saveTypeStylesConfig(config);
}

export function setActiveTypeStyle(styleId) {
  const config = getTypeStylesConfig();
  if (styleId && config.typeStyles?.[styleId]) config.activeTypeStyleId = styleId;
  return saveTypeStylesConfig(config);
}

export function getEffectStylesConfig() {
  return readJson(EFFECT_STYLES_FILE, {
    activeEffectStyleId: DEFAULT_EFFECT_STYLE_ID,
    effectStyles: {}
  });
}

export function saveEffectStylesConfig(config) {
  writeJson(EFFECT_STYLES_FILE, config);
  return config;
}

export function getEffectStyle(styleId) {
  const config = getEffectStylesConfig();
  return (
    config.effectStyles?.[styleId] ||
    config.effectStyles?.[config.activeEffectStyleId] ||
    Object.values(config.effectStyles || {})[0] ||
    null
  );
}

export function upsertEffectStyle(style) {
  if (!style?.id || !style?.name) throw new Error('Effect style must include id and name');
  const config = getEffectStylesConfig();
  const existing = config.effectStyles?.[style.id] || {};
  config.effectStyles = config.effectStyles || {};
  config.effectStyles[style.id] = {
    ...existing,
    ...style,
    depth: Boolean(style.depth ?? existing.depth),
    accent: Boolean(style.accent ?? existing.accent)
  };
  return saveEffectStylesConfig(config);
}

export function deleteEffectStyle(styleId) {
  const config = getEffectStylesConfig();
  const target = config.effectStyles?.[styleId];
  if (!target) throw new Error(`Effect style "${styleId}" not found`);
  if (target.builtIn) throw new Error(`Cannot delete built-in effect style "${styleId}"`);
  delete config.effectStyles[styleId];
  if (config.activeEffectStyleId === styleId) config.activeEffectStyleId = DEFAULT_EFFECT_STYLE_ID;
  return saveEffectStylesConfig(config);
}

export function setActiveEffectStyle(styleId) {
  const config = getEffectStylesConfig();
  if (styleId && config.effectStyles?.[styleId]) config.activeEffectStyleId = styleId;
  return saveEffectStylesConfig(config);
}

export function buildEffectsCss(effectStyle) {
  const style = effectStyle || getEffectStyle();
  const blocks = [];

  if (style?.depth) {
    blocks.push(`/* Depth effect */
:root {
  --bc-depth-inner: inset 0 0 4px 0 rgba(255, 255, 255, 0.18);
}
:is(
  button,
  input,
  textarea,
  select,
  .bc-btn,
  .bc-btn-outline,
  .bc-btn-primary,
  .bc-input,
  .bc-textarea,
  .bc-select,
  .bc-card,
  .bc-card-interactive,
  .bc-pricing-card,
  .bc-drawer-panel,
  .bc-image-slot,
  .bc-faq-item,
  .bc-accordion,
  .bc-badge,
  .bc-count-pill,
  .bc-team-list-row,
  .bc-team-editorial-row,
  .bc-feature-list-row,
  .bc-feature-editorial-row,
  .bc-faq-editorial-row,
  .bc-pricing-list-row,
  .bc-blog-index-row,
  .bc-blog-mosaic-item,
  .bc-image-strip-item,
  .bc-about-centered-image,
  .bc-about-editorial-images,
  .bc-blog-spread-media,
  .bc-feature-bento-image,
  .bc-gallery-contact,
  .bc-gallery-filmstrip,
  .bc-gallery-masonry,
  .bc-gallery-spotlight,
  .bc-gallery-spotlight-grid,
  .bc-hero-frame-media,
  .bc-hero-frame-media-col,
  .bc-hero-masthead-img,
  .bc-hero-masthead-media,
  .bc-hero-monolith-img,
  .bc-hero-monolith-media,
  .bc-image-collage,
  .bc-image-collage-fill,
  .bc-image-collage-pair,
  .bc-image-grid,
  .bc-image-grid-row,
  .bc-image-strip,
  .bc-team-spotlight,
  [class*="bc-"][class*="-card"]
) {
  box-shadow: var(--bc-depth-inner);
}
:is(.bc-card, .bc-card-interactive, .bc-pricing-card, .bc-drawer-panel, .bc-image-slot, .bc-faq-item) {
  box-shadow: var(--bc-depth-inner), var(--shadow-sm);
}
:is(.bc-input, .bc-textarea, .bc-select, input, textarea, select):focus {
  box-shadow: var(--bc-depth-inner), 0 0 0 3px hsl(var(--ring) / 0.15);
}
.bc-card-interactive:hover {
  box-shadow: var(--bc-depth-inner), var(--shadow-md);
}`);
  }

  if (style?.accent) {
    blocks.push(`/* Accent flourishes */
.bc-eyebrow::before {
  content: '';
  display: inline-block;
  width: 1.4rem;
  height: 2px;
  margin-right: 0.5rem;
  border-radius: 999px;
  background: linear-gradient(90deg, hsl(var(--primary)), hsl(var(--primary) / 0.15));
  vertical-align: middle;
}
.bc-display::after {
  content: '.';
  color: hsl(var(--primary));
}
.bc-h1,
.bc-h2 {
  background-image: linear-gradient(100deg, currentColor 0%, currentColor 55%, hsl(var(--primary)) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}
.bc-bg-content .bc-h1,
.bc-bg-content .bc-h2,
.bc-cta-full .bc-h1,
.bc-cta-full .bc-h2,
.bc-hero-poster .bc-h1,
.bc-hero-poster .bc-h2,
.bc-hero-stage .bc-h1,
.bc-hero-stage .bc-h2 {
  background-image: none;
  -webkit-text-fill-color: currentColor;
}
.bc-section-intro::before {
  content: '';
  display: block;
  width: 2.75rem;
  height: 3px;
  margin-bottom: 1rem;
  border-radius: 999px;
  background: linear-gradient(90deg, hsl(var(--primary)), hsl(var(--primary) / 0.1));
}
.bc-section-intro-center::before {
  margin-left: auto;
  margin-right: auto;
}
.bc-public-nav-icon {
  color: hsl(var(--primary));
}
.bc-feature-icon {
  box-shadow: 0 0 0 4px hsl(var(--primary) / 0.14);
}
.bc-feature-editorial-row > span,
.bc-feature-list-row > span,
.bc-stat-editorial-list span {
  color: hsl(var(--primary));
}
.bc-card,
.bc-pricing-card,
.bc-faq-item,
.bc-accordion,
.bc-image-slot {
  border-color: hsl(var(--primary) / 0.18);
}
.bc-card:hover,
.bc-pricing-card:hover,
.bc-faq-item:hover {
  border-color: hsl(var(--primary) / 0.4);
}
.bc-section-muted,
.bc-cta-band {
  background-image: radial-gradient(circle at 12% 0%, hsl(var(--primary) / 0.1), transparent 42%), radial-gradient(circle at 88% 100%, hsl(var(--primary) / 0.08), transparent 38%);
  background-repeat: no-repeat;
}
.bc-prose ul li::marker,
.bc-prose ol li::marker {
  color: hsl(var(--primary));
}`);
  }

  return blocks.join('\n\n');
}

function cssFamily(role) {
  if (!role) return 'inherit';
  const family = role.family || 'inherit';
  const fallback = role.fallback ? `, ${role.fallback}` : '';
  return `${family}${fallback}`;
}

function roleCss(className, role) {
  if (!role) return '';
  const lines = [
    `  font-family: ${cssFamily(role)};`,
    `  font-weight: ${role.weight ?? 400};`,
    `  font-style: ${role.style || 'normal'};`,
    role.size ? `  font-size: ${role.size};` : '',
    role.lineHeight != null ? `  line-height: ${role.lineHeight};` : '',
    role.letterSpacing ? `  letter-spacing: ${role.letterSpacing};` : '',
    role.maxWidth && role.maxWidth !== 'none' ? `  max-width: ${role.maxWidth};` : '',
    role.textWrap ? `  text-wrap: ${role.textWrap};` : ''
  ].filter(Boolean);
  return `${className} {\n${lines.join('\n')}\n}`;
}

export function generateDesignCss(foundation, type) {
  const f = foundation || getFoundationStyle();
  const t = type || getTypeStyle();
  const geometry = f?.geometry || {};
  const spacing = f?.spacing || {};
  const surface = f?.surface || {};
  const imagery = f?.imagery || {};
  const components = f?.components || {};
  const motion = f?.motion || {};
  const roles = t?.roles || {};
  const typeSpacing = t?.spacing || {};

  const imports = (t?.imports || []).map((url) => `@import url('${url}');`).join('\n');
  const roleVars = Object.entries(roles)
    .map(([role, value]) => `  --font-${role}: ${cssFamily(value)};`)
    .join('\n');

  const roleClasses = Object.entries(roles)
    .map(([role, value]) => roleCss(`.type-${role}`, value))
    .join('\n\n');

  return `${imports}
:root {
  --radius-sm: calc(var(--radius) * 0.7);
  --radius-lg: calc(var(--radius) * 1.35);
  --border-width: ${geometry.borderWidth || '1px'};
  --divider-style: ${geometry.dividerStyle || 'solid'};
  --section-space: ${spacing.sectionSpace || 'clamp(4rem, 8vw, 7rem)'};
  --container-width: ${spacing.containerWidth || '1180px'};
  --grid-gap: ${spacing.gridGap || '1.5rem'};
  --card-radius: var(--radius);
  --button-radius: var(--radius);
  --input-radius: var(--radius);
  --input-border-width: ${components.inputBorderWidth || geometry.borderWidth || '1px'};
  --shadow-sm: ${surface.shadowSm || '0 1px 2px 0 rgb(0 0 0 / 0.05)'};
  --shadow-md: ${surface.shadowMd || '0 4px 6px -1px rgb(0 0 0 / 0.1)'};
  --shadow-lg: ${surface.shadowLg || '0 10px 15px -3px rgb(0 0 0 / 0.1)'};
  --motion-duration: ${motion.duration || '450ms'};
  --motion-ease: ${motion.ease || 'cubic-bezier(.22,1,.36,1)'};
  --image-radius: var(--radius);
  --image-hover-scale: ${motion.hoverScale || '1.02'};
  --texture-opacity: ${surface.textureOpacity ?? 0};
  --paragraph-spacing: ${typeSpacing.paragraph || '0.9em'};
  --heading-margin-top: ${typeSpacing.headingMarginTop || '0'};
  --heading-margin-bottom: ${typeSpacing.headingMarginBottom || '0.45em'};
  --label-tracking: ${typeSpacing.labelTracking || '0.12em'};
${roleVars}
}

${roleClasses}

body,
.bc-body {
  font-family: var(--font-body);
  font-weight: ${roles.body?.weight ?? 400};
  line-height: ${roles.body?.lineHeight ?? 1.7};
  letter-spacing: ${roles.body?.letterSpacing || '0'};
}

.bc-display {
  font-family: var(--font-display);
  font-weight: ${roles.display?.weight ?? 600};
  font-style: ${roles.display?.style || 'normal'};
  line-height: ${roles.display?.lineHeight ?? 1.05};
  letter-spacing: ${roles.display?.letterSpacing || '-0.03em'};
  text-wrap: ${roles.display?.textWrap || 'balance'};
}

.bc-h1,
.bc-h2,
.bc-h3 {
  font-family: var(--font-heading);
  font-weight: ${roles.heading?.weight ?? 600};
  font-style: ${roles.heading?.style || 'normal'};
  letter-spacing: ${roles.heading?.letterSpacing || '-0.02em'};
  text-wrap: ${roles.heading?.textWrap || 'balance'};
  margin-top: var(--heading-margin-top);
  margin-bottom: var(--heading-margin-bottom);
}

.bc-lead {
  font-family: var(--font-body);
  font-weight: ${roles.body?.weight ?? 400};
  line-height: 1.65;
  letter-spacing: ${roles.body?.letterSpacing || '0'};
  max-width: ${roles.body?.maxWidth || '68ch'};
}

.bc-eyebrow {
  font-family: var(--font-label);
  font-weight: ${roles.label?.weight ?? 600};
  font-size: ${roles.label?.size || '0.72rem'};
  line-height: ${roles.label?.lineHeight || 1.2};
  letter-spacing: ${roles.label?.letterSpacing || 'var(--label-tracking)'};
}

.bc-btn,
.bc-nav-link,
.bc-badge {
  font-family: var(--font-label);
  letter-spacing: ${roles.label?.letterSpacing || '0.02em'};
}

.bc-section {
  padding: var(--section-space) 0;
}

.bc-container {
  max-width: var(--container-width);
}

.bc-grid {
  gap: var(--grid-gap);
}

.bc-card {
  border-radius: var(--card-radius);
  border-width: var(--border-width);
  box-shadow: var(--shadow-sm);
}

.bc-btn {
  border-radius: var(--button-radius);
  transition-duration: var(--motion-duration);
  transition-timing-function: var(--motion-ease);
}

.bc-input,
.bc-textarea,
.bc-select {
  border-radius: var(--input-radius);
  border-width: var(--input-border-width);
}

.bc-image-slot,
.bc-image-slot img {
  border-radius: var(--image-radius);
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.001ms !important;
    transition-duration: 0.001ms !important;
  }
}
`;
}
