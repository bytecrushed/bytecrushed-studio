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

## 3. Colour System
Built around **Electric Cobalt (`#3404d1`)** on a crisp gallery-white Swiss editorial canvas — achieving **9.3:1 WCAG AAA contrast** both for `#3404d1` on white and `#ffffff` on `#3404d1`.

| Role | Token | Hex / Value | Usage |
|---|---|---|---|
| **Primary Brand** | `--accent` | `#3404d1` | Brand mark, primary CTAs, links, eyebrows, active states, signature featured card, charts |
| **Brand Hover** | `--accent-hover` | `#2803a6` | Primary button hover state |
| **Brand Soft Wash** | `--accent-soft` | `#eeebff` | Icon chips, preset tags, step badges, subtle hover fills |
| **Brand Border** | `--accent-border` | `rgba(52, 4, 209, 0.22)` | Elevated containers & outline hover borders |
| **Ink on Brand** | `--accent-ink` | `#ffffff` | Text & icons on `#3404d1` surfaces |
| **Canvas** | `--bg` | `#f7f7fb` | Page background (cool architectural off-white) |
| **Card Surface** | `--surface` | `#ffffff` | Cards, panels, inputs, headers, footer |
| **Elevated Surface** | `--surface-elevated` | `#f0eff9` | Subtle tinted framing & secondary surfaces |
| **Primary Ink** | `--ink` | `#0d0d16` | Headlines, titles, primary UI copy |
| **Muted Ink** | `--ink-muted` | `#4f4f66` | Body paragraphs, descriptions |
| **Subtle Ink** | `--ink-subtle` | `#74748c` | Captions, metadata, placeholders |
| **Success** | `--success` | `#0d8a5a` | Verified domains, paid orders, completed buyouts |
| **Warning** | `--warning` | `#b45309` | Past-due grace alerts, return requests |
| **Danger** | `--danger` | `#cf2e3e` | Destructive actions & validation errors |

## 4. Typography
- **Headings, Display & Labels (`--font-heading`):** **Google Sans** (variable font, 400–700). Tight negative tracking (`-0.025em` to `-0.03em`) on large display headings; medium weight (`500`).
- **Body Copy (`--font-sans`):** **Plus Jakarta Sans** — crisp legibility across desktop and mobile.
- **Code / Slugs / Keys (`--font-mono`):** **JetBrains Mono** — reserved strictly for technical code, keyboard shortcuts, and API keys.
- **Eyebrows (`.bc-eyebrow`):** Always natural sentence/title case (never all-caps), set in Google Sans `#3404d1` with a 14px cobalt accent bar.

## 5. Pricing Positioning
- **Fixed Starter Build:** £199 one-off + £49/mo Essential Hosting & Portal (buyout £595–£695)
- **E-Commerce & Accounts:** £499 starting scope + £99/mo Commerce & Accounts Care (buyout £1,295)
- **Zero Lock-In:** 100% portable standalone Next.js + SQLite zip export available in one click anytime.
