import { DEFAULT_THEME_CONFIG, FONT_PAIRINGS, STYLE_PRESETS } from './presets.js';

const RADIUS_MAP = {
  none: { sm: '0px', md: '0px', lg: '0px', pill: '0px' },
  subtle: { sm: '4px', md: '8px', lg: '12px', pill: '9999px' },
  rounded: { sm: '8px', md: '14px', lg: '22px', pill: '9999px' },
  pill: { sm: '12px', md: '20px', lg: '28px', pill: '9999px' }
};

const BORDER_MAP = {
  none: '0px',
  hairline: '1px',
  medium: '1.5px',
  bold: '2px'
};

const SHADOW_MAP = {
  none: { sm: 'none', md: 'none' },
  soft: {
    sm: '0 2px 10px rgba(0, 0, 0, 0.06)',
    md: '0 12px 32px rgba(0, 0, 0, 0.09)'
  },
  elevated: {
    sm: '0 4px 16px rgba(15, 23, 42, 0.08)',
    md: '0 18px 44px rgba(15, 23, 42, 0.14)'
  },
  hard: {
    sm: '3px 3px 0px var(--bc-border)',
    md: '6px 6px 0px var(--bc-border)'
  }
};

const MOTION_MAP = {
  none: '0ms',
  subtle: '180ms',
  expressive: '280ms'
};

export function resolveTheme(rawConfig = {}) {
  const config = { ...DEFAULT_THEME_CONFIG, ...(rawConfig || {}) };
  const preset = STYLE_PRESETS[config.presetId] || STYLE_PRESETS['swiss-minimal'];
  const mode = config.mode === 'dark' || config.mode === 'light' ? config.mode : preset.defaultMode;
  const basePalette = preset.palettes[mode] || preset.palettes.light;
  const overrides = config.paletteOverrides && typeof config.paletteOverrides === 'object'
    ? config.paletteOverrides
    : {};

  const palette = {
    ...basePalette,
    ...Object.fromEntries(
      Object.entries(overrides).filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
    )
  };

  const fontId = config.fontPairing && FONT_PAIRINGS[config.fontPairing] ? config.fontPairing : preset.fontPairing;
  const fonts = FONT_PAIRINGS[fontId] || FONT_PAIRINGS.swiss;
  const radiusKey = config.radiusScale && RADIUS_MAP[config.radiusScale] ? config.radiusScale : preset.radiusScale;
  const borderKey = config.borderWeight && BORDER_MAP[config.borderWeight] ? config.borderWeight : preset.borderWeight;
  const shadowKey = config.shadowDepth && SHADOW_MAP[config.shadowDepth] ? config.shadowDepth : preset.shadowDepth;
  const motionKey = config.motionLevel && MOTION_MAP[config.motionLevel] ? config.motionLevel : preset.motionLevel;

  const radii = RADIUS_MAP[radiusKey];
  const shadows = SHADOW_MAP[shadowKey];

  const cssVars = {
    '--bc-bg': palette.background,
    '--bc-surface': palette.surface,
    '--bc-surface-muted': palette.surfaceMuted,
    '--bc-fg': palette.foreground,
    '--bc-fg-muted': palette.mutedForeground,
    '--bc-primary': palette.primary,
    '--bc-primary-fg': palette.primaryForeground,
    '--bc-accent': palette.accent,
    '--bc-accent-fg': palette.accentForeground,
    '--bc-border': palette.border,
    '--bc-border-w': BORDER_MAP[borderKey],
    '--bc-radius-sm': radii.sm,
    '--bc-radius-md': radii.md,
    '--bc-radius-lg': radii.lg,
    '--bc-radius-pill': radii.pill,
    '--bc-shadow-sm': shadows.sm,
    '--bc-shadow-md': shadows.md,
    '--bc-font-display': fonts.display,
    '--bc-font-body': fonts.body,
    '--bc-font-mono': fonts.mono,
    '--bc-display-tracking': preset.displayTracking,
    '--bc-section-y': preset.sectionPaddingY,
    '--bc-motion-duration': MOTION_MAP[motionKey],
    // Unified shadcn-compatible token aliases (100% synced with active preset & fine-tune knobs)
    '--background': palette.background,
    '--foreground': palette.foreground,
    '--card': palette.surface,
    '--card-foreground': palette.foreground,
    '--muted': palette.surfaceMuted,
    '--muted-foreground': palette.mutedForeground,
    '--primary': palette.primary,
    '--primary-foreground': palette.primaryForeground,
    '--accent': palette.accent,
    '--accent-foreground': palette.accentForeground,
    '--border': palette.border,
    '--ring': palette.accent,
    '--radius': radii.md
  };

  return {
    preset,
    mode,
    palette,
    fonts,
    radiusScale: radiusKey,
    borderWeight: borderKey,
    shadowDepth: shadowKey,
    motionLevel: motionKey,
    cssVars
  };
}

export function buildThemeCssText(rawConfig = {}) {
  const resolved = resolveTheme(rawConfig);
  const vars = Object.entries(resolved.cssVars)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join('\n');
  return `:root {\n${vars}\n}\n`;
}
