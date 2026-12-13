export const DEFAULT_THEME_SEEDS = {
  accents: ['#1f1f1f'],
  backgrounds: ['#ffffff', '#f1f1f1']
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function hexToHsl(hex) {
  const clean = String(hex || '').trim().replace(/^#/, '');
  const full =
    clean.length === 3
      ? clean.split('').map((part) => part + part).join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: l * 100 };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return { h: h * 60, s: s * 100, l: l * 100 };
}

function parseHslString(value) {
  const match = String(value || '')
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?)%\s+(\d+(?:\.\d+)?)%$/);
  if (!match) return null;
  return {
    h: clamp(Number(match[1]), 0, 360),
    s: clamp(Number(match[2]), 0, 100),
    l: clamp(Number(match[3]), 0, 100)
  };
}

export function parseColor(value, fallback = { h: 0, s: 0, l: 50 }) {
  if (value && typeof value === 'object' && Number.isFinite(value.h)) {
    return {
      h: clamp(Number(value.h), 0, 360),
      s: clamp(Number(value.s ?? 0), 0, 100),
      l: clamp(Number(value.l ?? 50), 0, 100)
    };
  }
  const text = String(value || '').trim();
  if (!text) return { ...fallback };
  if (text.startsWith('#') || /^[0-9a-f]{3,8}$/i.test(text)) {
    return hexToHsl(text);
  }
  return parseHslString(text) || { ...fallback };
}

function hsl(color) {
  return `${Math.round(color.h)} ${Math.round(color.s)}% ${Math.round(color.l)}%`;
}

function mix(a, b, amount) {
  const t = clamp(amount, 0, 1);
  const delta = ((b.h - a.h + 540) % 360) - 180;
  return {
    h: (a.h + delta * t + 360) % 360,
    s: a.s + (b.s - a.s) * t,
    l: a.l + (b.l - a.l) * t
  };
}

function shift(color, lightness = 0, saturation = 0) {
  return {
    h: color.h,
    s: clamp(color.s + saturation, 0, 100),
    l: clamp(color.l + lightness, 0, 100)
  };
}

function contrastText(color) {
  return hsl(
    color.l > 62
      ? { h: color.h, s: 10, l: 9 }
      : { h: color.h, s: 8, l: 97 }
  );
}

function ensureContrast(color, background, minimum, darkMode) {
  let next = { ...color };
  if (darkMode) {
    if (next.l < background.l + minimum) next.l = clamp(background.l + minimum, 25, 88);
  } else if (next.l > background.l - minimum) {
    next.l = clamp(background.l - minimum, 12, 78);
  }
  return next;
}

function normalizeSeeds(list, fallback, max) {
  const values = (Array.isArray(list) ? list : [])
    .map((value) => String(value || '').trim())
    .filter(Boolean)
    .slice(0, max);
  if (values.length === 0) return fallback.slice(0, max);
  return values;
}

function buildMode({ background, altBackground, accents, darkMode, profile }) {
  const layered = profile.backgroundMode !== 'single';
  const surfaceStep = Number(profile.surfaceStep ?? (darkMode ? 3 : 2));
  const borderMix = Number(profile.borderMix ?? 0.16);
  const contrastLevel = profile.contrast || 'medium';
  const minimum = contrastLevel === 'high' ? 38 : contrastLevel === 'low' ? 24 : 30;

  const foreground = mix(
    background,
    darkMode
      ? { h: background.h, s: 8, l: 96 }
      : { h: background.h, s: 12, l: 8 },
    0.9
  );
  const primarySeed = accents[0];
  const secondarySeed = accents[1] || mix(primarySeed, background, 0.55);
  const tertiarySeed = accents[2] || mix(secondarySeed, background, 0.5);

  const primary = ensureContrast(primarySeed, background, minimum, darkMode);
  const secondary = mix(secondarySeed, background, layered ? 0.52 : 0.72);
  secondary.s = Math.min(secondary.s, layered ? 55 : 38);
  const muted =
    layered && altBackground
      ? mix(background, altBackground, darkMode ? 0.42 : 0.32)
      : shift(background, darkMode ? surfaceStep : -surfaceStep, -2);
  const mutedForeground = mix(foreground, background, 0.38);
  const accent = mix(tertiarySeed, background, layered ? 0.42 : 0.62);
  accent.s = Math.min(accent.s, 62);
  const border = mix(background, foreground, borderMix);
  const card = shift(background, darkMode ? surfaceStep * 0.8 : surfaceStep * 0.5, 0);
  const destructive = {
    h: 0,
    s: contrastLevel === 'high' ? 72 : 62,
    l: darkMode ? 58 : 47
  };

  return {
    background: hsl(background),
    foreground: hsl(foreground),
    card: hsl(card),
    'card-foreground': hsl(foreground),
    popover: hsl(card),
    'popover-foreground': hsl(foreground),
    primary: hsl(primary),
    'primary-foreground': contrastText(primary),
    secondary: hsl(secondary),
    'secondary-foreground': contrastText(secondary),
    muted: hsl(muted),
    'muted-foreground': hsl(mutedForeground),
    accent: hsl(accent),
    'accent-foreground': contrastText(accent),
    destructive: hsl(destructive),
    'destructive-foreground': contrastText(destructive),
    border: hsl(border),
    input: hsl(border),
    ring: hsl(primary)
  };
}

export function generateThemeColors({ accents, backgrounds, foundation = null } = {}) {
  const accentSeeds = normalizeSeeds(accents, DEFAULT_THEME_SEEDS.accents, 3).map((value) =>
    parseColor(value, parseColor(DEFAULT_THEME_SEEDS.accents[0]))
  );
  const backgroundSeeds = normalizeSeeds(backgrounds, DEFAULT_THEME_SEEDS.backgrounds, 2).map(
    (value) => parseColor(value, parseColor(DEFAULT_THEME_SEEDS.backgrounds[0]))
  );

  const first = backgroundSeeds[0];
  const second = backgroundSeeds[1];
  let lightBackground = first;
  let darkBackground = second;
  if (!darkBackground) {
    if (first.l >= 45) {
      darkBackground = { ...first, l: clamp(first.l * 0.1, 5, 12) };
    } else {
      darkBackground = first;
      lightBackground = { ...first, l: clamp(88 + first.l * 0.08, 90, 98) };
    }
  }

  const profile = foundation?.color || {};
  return {
    light: buildMode({
      background: lightBackground,
      altBackground: darkBackground,
      accents: accentSeeds,
      darkMode: false,
      profile
    }),
    dark: buildMode({
      background: darkBackground,
      altBackground: lightBackground,
      accents: accentSeeds,
      darkMode: true,
      profile
    })
  };
}
