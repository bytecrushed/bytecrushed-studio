# bytecrushed studios — Brand Identity

## 1. Name & Verbal Identity
- **Brand name:** `bytecrushed studios` (always lowercase — never capitalised as `ByteCrushed` or `BYTECRUSHED`).
- **One-liner:** UK web and e-commerce studio offering affordable custom websites and online shops on a simple monthly care plan — with an easy mobile editor, zero sales commissions, and full code buyout anytime.
- **Tone of voice:** Plain-English, calm, honest, and practical. No agency jargon, no false urgency, no hidden fees.

## 2. Brand Mark & Lockup
- **Icon (`BrandIcon`):** A 32×32 rounded `#3404d1` cobalt squircle containing a geometric compressed lowercase `b` ("crushed byte") in pure white (`#ffffff`) with an offset accent bit in `#a894ff`.
- **Wordmark (`BrandLockup`):** Icon paired with `bytecrushed studios` set in **Google Sans** (`font-weight: 500` on `bytecrushed` in `#0d0d16`, `font-weight: 400` on `studios` in `#4f4f66`, letter-spacing `-0.025em`).
- **Inverted variant:** White `#ffffff` squircle with `#3404d1` mark and white wordmark for placement on `#3404d1` cobalt or `#0d0d16` dark surfaces.
- **Assets:**
  - Component: `platform/src/components/BrandMark.tsx`
  - Favicon: `platform/src/app/icon.svg`
  - PWA icons: `platform/public/icon-192.svg`, `platform/public/icon-512.svg`

## 3. Colour System (Automatic Light & Dark Mode)
Built around **Electric Cobalt (`#3404d1`)** with automatic `prefers-color-scheme` support (`color-scheme: light dark`):
- **Light mode:** Crisp gallery-white canvas (`#f7f7fb` / `#ffffff`) where `#3404d1` hits **9.3:1 WCAG AAA contrast** both as foreground text on white and with white text on solid `#3404d1`.
- **Dark mode:** Deep obsidian canvas (`#0b0c12` / `#13141e`) where filled brand elements (`BrandIcon`, primary buttons, active tabs, featured card) keep solid **`#3404d1`** with white ink (**9.3:1 AAA**), while foreground accent text/eyebrows/icons automatically shift to luminous periwinkle-cobalt **`#a894ff`** (**8.2:1 AAA** on dark).

| Role | Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|---|
| **Primary Brand Fill** | `--accent` | `#3404d1` | `#3404d1` | Brand mark, primary CTAs, active tabs, featured cobalt card |
| **Brand Hover** | `--accent-hover` | `#2803a6` | `#4314e4` | Primary button hover state |
| **Accent Text / Icons** | `--accent-text` | `#3404d1` | `#a894ff` | Eyebrows, links, icons, checkmarks, hero highlight, charts |
| **Brand Soft Wash** | `--accent-soft` | `#eeebff` | `rgba(52, 4, 209, 0.24)` | Icon chips, preset tags, step badges, subtle hover fills |
| **Brand Border** | `--accent-border` | `rgba(52, 4, 209, 0.22)` | `rgba(168, 148, 255, 0.30)` | Elevated containers & outline hover borders |
| **Ink on Brand** | `--accent-ink` | `#ffffff` | `#ffffff` | Text & icons on `#3404d1` surfaces |
| **Canvas** | `--bg` | `#f7f7fb` | `#0b0c12` | Page background |
| **Card Surface** | `--surface` | `#ffffff` | `#13141e` | Cards, panels, modals |
| **Elevated Surface** | `--surface-elevated` | `#f0eff9` | `#1a1c29` | Secondary tinted surfaces |
| **Primary Ink** | `--ink` | `#0d0d16` | `#f3f3f8` | Headlines, titles, primary UI copy |
| **Muted Ink** | `--ink-muted` | `#4f4f66` | `#a4a4bc` | Body paragraphs, descriptions |
| **Subtle Ink** | `--ink-subtle` | `#74748c` | `#7d7d96` | Captions, metadata, placeholders |
| **Success** | `--success` | `#0d8a5a` | `#34d399` | Verified domains, paid orders, completed buyouts |
| **Warning** | `--warning` | `#b45309` | `#fbbf24` | Past-due grace alerts, return requests |
| **Danger** | `--danger` | `#cf2e3e` | `#f87171` | Destructive actions & validation errors |

## 4. Typography
- **Headings, Display & Labels (`--font-heading`):** **Google Sans** (variable font, 400–700). Tight negative tracking (`-0.025em` to `-0.03em`) on large display headings; medium weight (`500`).
- **Body Copy (`--font-sans`):** **Plus Jakarta Sans** — crisp legibility across desktop and mobile.
- **Code / Slugs / Keys (`--font-mono`):** **JetBrains Mono** — reserved strictly for technical code, keyboard shortcuts, and API keys.
- **Eyebrows (`.bc-eyebrow`):** Always natural sentence/title case (never all-caps), set in Google Sans `#3404d1` with a 14px cobalt accent bar.

## 5. Pricing Positioning
- **Fixed Starter Build:** £199 one-off + £49/mo Essential Hosting & Portal (buyout £595–£695)
- **E-Commerce & Accounts:** £499 starting scope + £99/mo Commerce & Accounts Care (buyout £1,295)
- **Zero Lock-In:** 100% portable standalone Next.js + SQLite zip export available in one click anytime.
