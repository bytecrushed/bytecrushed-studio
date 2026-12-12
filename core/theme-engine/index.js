import path from 'node:path';
import { CONFIG_DIR, readJson, writeJson } from '../configuration/index.js';

const THEMES_FILE = path.join(CONFIG_DIR, 'themes.json');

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

export function upsertTheme(theme) {
  if (!theme || !theme.id || !theme.name) {
    throw new Error('Theme must include id and name');
  }
  const config = getThemesConfig();
  const existing = config.themes[theme.id] || {};
  config.themes[theme.id] = {
    ...existing,
    ...theme,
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

export function generateCssFromTheme(theme) {
  if (!theme) return '';
  const tokens = theme.tokens || {};
  const lightVars = Object.entries(theme.light || {})
    .map(([k, v]) => `  --${k}: ${v};`)
    .join('\n');
  const darkVars = Object.entries(theme.dark || {})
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
`;
}
