export const FONT_PAIRINGS = {
  swiss: {
    id: 'swiss',
    name: 'Swiss Neo-Grotesk',
    display: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    body: '"Inter", system-ui, -apple-system, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap'
  },
  editorial: {
    id: 'editorial',
    name: 'Luxury Editorial Serif',
    display: '"Instrument Serif", Georgia, serif',
    body: '"Plus Jakarta Sans", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap'
  },
  humanist: {
    id: 'humanist',
    name: 'Warm Humanist Craft',
    display: '"Fraunces", Georgia, serif',
    body: '"DM Sans", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,700&family=JetBrains+Mono:wght@400&display=swap'
  },
  studio: {
    id: 'studio',
    name: 'Modern Studio Tech',
    display: '"Space Grotesk", system-ui, sans-serif',
    body: '"Inter", system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&family=Space+Grotesk:wght@500;600;700&display=swap'
  },
  brutalist: {
    id: 'brutalist',
    name: 'Bold Industrial Display',
    display: '"Syne", system-ui, sans-serif',
    body: '"IBM Plex Sans", system-ui, sans-serif',
    mono: '"IBM Plex Mono", ui-monospace, monospace',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&family=Syne:wght@700;800&display=swap'
  }
};

export const STYLE_PRESETS = {
  'swiss-minimal': {
    id: 'swiss-minimal',
    name: 'Swiss Minimal',
    tagline: 'Crisp hairline rules, sharp geometry, high-clarity typographic hierarchy.',
    defaultMode: 'light',
    fontPairing: 'swiss',
    radiusScale: 'subtle',
    borderWeight: 'hairline',
    shadowDepth: 'none',
    motionLevel: 'subtle',
    displayTracking: '-0.03em',
    sectionPaddingY: '5rem',
    palettes: {
      light: {
        background: '#fafaf9',
        surface: '#ffffff',
        surfaceMuted: '#f3f2ef',
        foreground: '#111214',
        mutedForeground: '#595b62',
        primary: '#111214',
        primaryForeground: '#ffffff',
        accent: '#1d4ed8',
        accentForeground: '#ffffff',
        border: '#e2e2df'
      },
      dark: {
        background: '#0c0d0f',
        surface: '#14161a',
        surfaceMuted: '#1c1f24',
        foreground: '#f5f5f4',
        mutedForeground: '#a1a1aa',
        primary: '#f5f5f4',
        primaryForeground: '#0c0d0f',
        accent: '#60a5fa',
        accentForeground: '#0c0d0f',
        border: '#272930'
      }
    }
  },
  'luxury-editorial': {
    id: 'luxury-editorial',
    name: 'Luxury Editorial',
    tagline: 'Refined serif display headlines, stone surfaces, calm asymmetric rhythm.',
    defaultMode: 'light',
    fontPairing: 'editorial',
    radiusScale: 'none',
    borderWeight: 'hairline',
    shadowDepth: 'none',
    motionLevel: 'subtle',
    displayTracking: '-0.02em',
    sectionPaddingY: '6rem',
    palettes: {
      light: {
        background: '#f5f1ea',
        surface: '#fbf9f5',
        surfaceMuted: '#ebe5db',
        foreground: '#191714',
        mutedForeground: '#645e55',
        primary: '#191714',
        primaryForeground: '#fbf9f5',
        accent: '#8c6239',
        accentForeground: '#ffffff',
        border: '#dcd5c9'
      },
      dark: {
        background: '#12100e',
        surface: '#1a1714',
        surfaceMuted: '#24201b',
        foreground: '#f4efe6',
        mutedForeground: '#a89f93',
        primary: '#f4efe6',
        primaryForeground: '#12100e',
        accent: '#c99b66',
        accentForeground: '#12100e',
        border: '#2e2923'
      }
    }
  },
  'warm-organic': {
    id: 'warm-organic',
    name: 'Warm Organic',
    tagline: 'Tactile earth tones, generous rounded forms, inviting independent craft feel.',
    defaultMode: 'light',
    fontPairing: 'humanist',
    radiusScale: 'rounded',
    borderWeight: 'hairline',
    shadowDepth: 'soft',
    motionLevel: 'subtle',
    displayTracking: '-0.02em',
    sectionPaddingY: '5.5rem',
    palettes: {
      light: {
        background: '#faf6ef',
        surface: '#ffffff',
        surfaceMuted: '#f2eadc',
        foreground: '#231c15',
        mutedForeground: '#6b5c4d',
        primary: '#2f4538',
        primaryForeground: '#faf6ef',
        accent: '#b4532a',
        accentForeground: '#ffffff',
        border: '#e5dac8'
      },
      dark: {
        background: '#141210',
        surface: '#1d1a16',
        surfaceMuted: '#27221c',
        foreground: '#f7f1e7',
        mutedForeground: '#b4a595',
        primary: '#8fb996',
        primaryForeground: '#141210',
        accent: '#df855b',
        accentForeground: '#141210',
        border: '#322b24'
      }
    }
  },
  'modern-saas': {
    id: 'modern-saas',
    name: 'Modern SaaS',
    tagline: 'Elevated surfaces, crisp technical clarity, structured bento sections.',
    defaultMode: 'light',
    fontPairing: 'studio',
    radiusScale: 'rounded',
    borderWeight: 'hairline',
    shadowDepth: 'elevated',
    motionLevel: 'expressive',
    displayTracking: '-0.03em',
    sectionPaddingY: '5.25rem',
    palettes: {
      light: {
        background: '#f8fafc',
        surface: '#ffffff',
        surfaceMuted: '#f1f5f9',
        foreground: '#0f172a',
        mutedForeground: '#475569',
        primary: '#0f172a',
        primaryForeground: '#ffffff',
        accent: '#0284c7',
        accentForeground: '#ffffff',
        border: '#e2e8f0'
      },
      dark: {
        background: '#090d16',
        surface: '#111827',
        surfaceMuted: '#1b2436',
        foreground: '#f8fafc',
        mutedForeground: '#94a3b8',
        primary: '#f8fafc',
        primaryForeground: '#090d16',
        accent: '#38bdf8',
        accentForeground: '#090d16',
        border: '#1f2b40'
      }
    }
  },
  'bold-brutalist': {
    id: 'bold-brutalist',
    name: 'Bold Brutalist',
    tagline: 'Thick structural borders, hard offset shadows, loud editorial personality.',
    defaultMode: 'light',
    fontPairing: 'brutalist',
    radiusScale: 'none',
    borderWeight: 'bold',
    shadowDepth: 'hard',
    motionLevel: 'subtle',
    displayTracking: '-0.035em',
    sectionPaddingY: '4.75rem',
    palettes: {
      light: {
        background: '#f5f2e8',
        surface: '#ffffff',
        surfaceMuted: '#ebe4d1',
        foreground: '#111111',
        mutedForeground: '#3f3f46',
        primary: '#111111',
        primaryForeground: '#f5f2e8',
        accent: '#e85d04',
        accentForeground: '#ffffff',
        border: '#111111'
      },
      dark: {
        background: '#111111',
        surface: '#1a1a1a',
        surfaceMuted: '#242424',
        foreground: '#f5f2e8',
        mutedForeground: '#c4c0b4',
        primary: '#f5f2e8',
        primaryForeground: '#111111',
        accent: '#f48c06',
        accentForeground: '#111111',
        border: '#f5f2e8'
      }
    }
  },
  'dark-studio': {
    id: 'dark-studio',
    name: 'Dark Studio',
    tagline: 'Deep obsidian surfaces, brushed copper accents, architectural precision.',
    defaultMode: 'dark',
    fontPairing: 'editorial',
    radiusScale: 'subtle',
    borderWeight: 'hairline',
    shadowDepth: 'soft',
    motionLevel: 'subtle',
    displayTracking: '-0.02em',
    sectionPaddingY: '5.5rem',
    palettes: {
      light: {
        background: '#f4f2ee',
        surface: '#ffffff',
        surfaceMuted: '#e8e4dc',
        foreground: '#121316',
        mutedForeground: '#575652',
        primary: '#121316',
        primaryForeground: '#f4f2ee',
        accent: '#b87d39',
        accentForeground: '#ffffff',
        border: '#dcd7ce'
      },
      dark: {
        background: '#090a0c',
        surface: '#121418',
        surfaceMuted: '#191c22',
        foreground: '#f4f2ee',
        mutedForeground: '#9e9d98',
        primary: '#f4f2ee',
        primaryForeground: '#090a0c',
        accent: '#d9a05b',
        accentForeground: '#090a0c',
        border: '#24272f'
      }
    }
  },
  'boutique-retail': {
    id: 'boutique-retail',
    name: 'Boutique Retail',
    tagline: 'Product-first clarity, generous gallery frames, calm UK retail trust.',
    defaultMode: 'light',
    fontPairing: 'swiss',
    radiusScale: 'subtle',
    borderWeight: 'hairline',
    shadowDepth: 'soft',
    motionLevel: 'subtle',
    displayTracking: '-0.025em',
    sectionPaddingY: '4.75rem',
    palettes: {
      light: {
        background: '#ffffff',
        surface: '#ffffff',
        surfaceMuted: '#f6f6f4',
        foreground: '#151515',
        mutedForeground: '#5c5c58',
        primary: '#151515',
        primaryForeground: '#ffffff',
        accent: '#15803d',
        accentForeground: '#ffffff',
        border: '#e7e7e3'
      },
      dark: {
        background: '#0f1011',
        surface: '#17181a',
        surfaceMuted: '#202225',
        foreground: '#f7f7f5',
        mutedForeground: '#a3a39e',
        primary: '#f7f7f5',
        primaryForeground: '#0f1011',
        accent: '#4ade80',
        accentForeground: '#0f1011',
        border: '#2a2c30'
      }
    }
  }
};

export const STYLE_PRESET_LIST = Object.values(STYLE_PRESETS);

export const DEFAULT_THEME_CONFIG = {
  presetId: 'swiss-minimal',
  mode: 'light',
  fontPairing: null,
  radiusScale: null,
  borderWeight: null,
  shadowDepth: null,
  motionLevel: null,
  paletteOverrides: {}
};
