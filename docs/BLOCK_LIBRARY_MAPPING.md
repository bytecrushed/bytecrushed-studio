# Block Library Mapping — HyperUI + HyperUX → ByteCrushed modules

Status: in progress — HyperUI-derived layouts implemented for CTA, logo cloud, newsletter, announcement, features, stats, testimonials, team, pricing, FAQ, about, and contact.
Owner: Studio frontend / module engine
Source libraries: HyperUI (MIT), HyperUX (interaction patterns)

This document defines how HyperUI components and template extracts become
ByteCrushed **module layouts**, and how HyperUX patterns become the shared
interaction layer. It is the contract the `sync-blocks` pipeline implements.

---

## 1. Golden rules

1. **Sections are modules.** A UI section becomes a `module-library/<id>/` package,
   never a one-off page. It must be installable, ordered, and editable like any module.
2. **Layout id = renderer branch.** A layout id is only real if the module renderer
   branches on it. Adding a layout means adding a render function.
3. **Manifest is the UI contract.** `layouts[]`, `configSchema.layout.options`,
   `editableContent`, `imageSlots` drive the Owner portal. They must match the renderer.
4. **Tokens only.** No raw hex/rgb or palette-specific Tailwind classes. Everything
   resolves through `--background/--foreground/--primary/...` and `--radius/--section-space`.
5. **Provenance is data.** Every layout records its HyperUI source, commit, and license.
6. **Template = recipe.** A full page is an ordered list of `{module, layout}` pairs,
   not a copied page.

---

## 2. The registration contract (fix the current drift first)

Current state: the HyperUI-derived modules now declare their catalog layouts.
Legacy ids remain as renderer aliases, but are no longer listed as manifest options.

| Module | Manifest declares | Legacy ids still accepted |
|---|---|---|
| hero | `editorial-frame` | poster-grid, monolith-split, magazine-masthead, floating-dossier, centered-stage, type-manifesto |
| features | `feature-grid`, `feature-split`, `feature-steps` | feature-wall, feature-list, feature-editorial, feature-bento, feature-icons, feature-background |
| stats | `stat-bordered`, `stat-icon`, `stat-stacked` | stat-bar, stat-cards, stat-editorial, stat-inline, stat-background |
| testimonials | `quote-cards`, `quote-rating`, `quote-centered` | quote-wall, quote-feature, quote-list, quote-rail, quote-background |
| team | `team-cards`, `team-profiles`, `team-compact` | team-grid, team-list, team-editorial, team-spotlight, team-minimal, team-background |
| pricing | `pricing-cards`, `pricing-featured`, `pricing-table` | pricing-list, pricing-compare, pricing-minimal, pricing-background |
| faq | `faq-accordion`, `faq-divided`, `faq-panel` | faq-list, faq-two-column, faq-editorial, faq-split, faq-background |
| about | `about-split`, `about-wide`, `about-stacked` | editorial-split, centered-story, image-led, text-only, duo, background |
| contact | `contact-split`, `contact-form`, `contact-grid` | split-editorial, centered-form |
| store | `product-wall` | product-wall, product-list |
| blog | `editorial-spread` | editorial-spread, minimal-index, horizontal-rail, magazine-mosaic |
| gallery | `spotlight-stack` | spotlight-stack, masonry-flow, contact-sheet, horizontal-filmstrip |

**Decision: one source of truth.** Layout declarations live in the block catalog
(`blocks/catalog/**`), and a script generates:

- `module-library/<id>/manifest.json` → `layouts[]` and `configSchema.layout.options`
- `module-library/<id>/config/defaults.json` → fields for new layouts
- a generated renderer registry consumed by `public/index.js`

No more hand-editing three places. The catalog is the input; manifests are output.

### ID convention

- Layout id: `<module>-<variant>` (e.g. `hero-split`, `feature-grid`, `store-cart`).
- Keep existing ids stable; new HyperUI-derived ids use the semantic name, not `hu-`.
- Provenance lives in catalog metadata, not the id.
- User-facing `name` is human ("Split Hero"); `description` is one line.

---

## 3. Component → layout map

Legend: **Keep** = existing layout, **Add** = new layout to build, **New module** = no module exists yet.

### 3.1 base (header / footer / nav)

Renderer: `module-library/base/public/index.js` (`HEADER_LAYOUTS`, `FOOTER_LAYOUTS`).

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Header (8) | `header-simple`, `header-cta`, `header-mega`, `header-announcement` | Add variants alongside header-classic/centered/split/overlay/utility/masthead |
| Marketing → Footers (12) | `footer-newsletter`, `footer-social`, `footer-sitemap`, `footer-cta` | Add alongside footer-line/minimal/compact/centered/statement/columns/wide |
| Marketing → Announcements (12) | `announcement` | **New module** (`cta` or `announcement`) |
| Marketing → Logo Clouds (10) | `logo-cloud` | **New module** |
| Marketing → Newsletter (8) | `newsletter` | **New module** (or `contact-newsletter`) |

### 3.2 hero

Renderer: `renderSectionHtml(type='hero')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Sections | `hero-split` (copy + image) | Add |
| Marketing → CTAs | `hero-centered` (centered, dual CTA) | Add |
| Marketing → Sections | `hero-gradient` (gradient background) | Add |
| Templates → Developer Tool | `hero-product` (screenshot + copy) | Add |
| Marketing → Newsletter | `hero-newsletter` (email capture) | Add |
| — | poster-grid, monolith-split, magazine-masthead, floating-dossier, centered-stage, type-manifesto, editorial-frame | Keep |

Data: `eyebrow`, `heading`, `subheading`, `primaryCtaLabel`, `primaryCtaHref`,
`secondaryCtaLabel`, `secondaryCtaHref`; image slot `heroImage`.

### 3.3 features

Renderer: `renderSectionHtml(type='features')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Feature Grids (1) | `feature-grid` (bordered card grid) | Implemented |
| Marketing → Feature Grids (2) | `feature-split` (copy beside a feature list) | Implemented |
| Marketing → Feature Grids (5) | `feature-steps` (numbered feature cards) | Implemented |
| — | feature-wall, feature-list, feature-editorial, feature-bento, feature-icons, feature-background | Keep (aliases) |

Data: `eyebrow`, `heading`, `description`; repeater `items[]` = `{title, description, icon?}`;
image slot `showcaseImage`.

### 3.4 stats

Renderer: `renderSectionHtml(type='stats')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Stats (1) | `stat-bordered` (centered heading + bordered stats) | Implemented |
| Application → Stats (4) | `stat-icon` (stat cards with icon badge) | Implemented |
| Application → Stats (6) | `stat-stacked` (label above value) | Implemented |
| — | stat-bar, stat-cards, stat-editorial, stat-inline, stat-background | Keep (aliases) |

Data: `eyebrow`, `heading`; repeater `metrics[]` = `{value, label, trend?}`.

### 3.5 testimonials

Renderer: `renderSectionHtml(type='testimonials')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Testimonials (2) | `quote-cards` (avatar + quote grid) | Implemented |
| Marketing → Testimonials (3) | `quote-rating` (star rating + avatar) | Implemented |
| Marketing → Testimonials (1) | `quote-centered` (single centered quote) | Implemented |
| — | quote-wall, quote-feature, quote-list, quote-rail, quote-background | Keep (aliases) |

Data: `eyebrow`, `heading`; repeater `quotes[]` = `{quote, author, role, avatar?, rating?}`.

### 3.6 team

Renderer: `renderSectionHtml(type='team')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Team Sections (1) | `team-cards` (portrait grid) | Implemented |
| Marketing → Team Sections (2) | `team-profiles` (wide portraits + bios) | Implemented |
| Marketing → Team Sections (3) | `team-compact` (circular portraits) | Implemented |
| — | team-grid, team-list, team-editorial, team-spotlight, team-minimal, team-background | Keep (aliases) |

Data: `eyebrow`, `heading`; repeater `members[]` = `{name, role, bio, portrait, socials?}`.

### 3.7 pricing

Renderer: `renderSectionHtml(type='pricing')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Pricing (2) | `pricing-cards` (three-up plan cards) | Implemented |
| Marketing → Pricing (1) | `pricing-featured` (featured tier emphasized) | Implemented |
| Marketing → Pricing (4) | `pricing-table` (feature matrix) | Implemented |
| — | pricing-list, pricing-compare, pricing-minimal, pricing-background | Keep (aliases) |

Data: `eyebrow`, `heading`, `description`; repeater `tiers[]` =
`{name, price, period, description, features[], featured, ctaLabel, ctaHref}`.

### 3.8 faq

Renderer: `renderSectionHtml(type='faq')`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → FAQs (1) | `faq-accordion` (card accordion) | Implemented |
| Marketing → FAQs (2) | `faq-divided` (divided question list) | Implemented |
| Marketing → FAQs (3) | `faq-panel` (muted panel) | Implemented |
| — | faq-list, faq-two-column, faq-editorial, faq-split, faq-background | Keep (aliases) |

Data: `eyebrow`, `heading`; repeater `items[]` = `{question, answer}`.

### 3.9 cta

Rendered via `renderSectionHtml(type='cta')` and packaged in `module-library/cta/`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → CTAs (7) | `cta-band` (centered band) | Implemented |
| Marketing → CTAs (2) | `cta-split` (copy + image) | Implemented |
| Marketing → CTAs (5) | `cta-offset` (offset panel) | Implemented |
| Marketing → CTAs (12) | `cta-centered` (centered stack) | Implemented |
| Marketing → Banners (3) | `cta-overlay` (image + overlay) | Implemented |

Data: `eyebrow`, `heading`, `description`, `primaryCtaLabel`, `primaryCtaHref`,
`secondaryCtaLabel`, `secondaryCtaHref`; image slots `bannerImage`, `backgroundImage`.

### 3.10 contact

Renderer: `module-library/contact/public/index.js` (`split-editorial`, `centered-form`).

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Contact Forms (5) | `contact-split` (copy + details beside form) | Implemented |
| Marketing → Contact Forms (1) | `contact-form` (centered form card) | Implemented |
| Marketing → Contact Forms (4) | `contact-grid` (two-column form grid) | Implemented |
| — | split-editorial, centered-form | Keep (aliases) |

Data already defined in `contact/manifest.json` (eyebrow, heading, description,
contactEmail, contactPhone, address, openingHours, submitButtonLabel, recipientEmail,
successMessage, locationImage, supportingImage).

### 3.11 blog

Renderer: `module-library/blog/public/index.js`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Blog Cards (12) | `blog-grid` | Add |
| Marketing → Blog Cards | `blog-feature` (featured + grid) | Add |
| Marketing → Blog Cards | `blog-list` | Add |
| — | editorial-spread, minimal-index, horizontal-rail, magazine-mosaic | Keep |

Data already defined in `blog/manifest.json` (blogEyebrow, blogTitle, blogDescription, posts[]).

### 3.12 gallery

Renderer: `module-library/gallery/public/index.js`.

HyperUI has **no gallery/lightbox**. Do not force it. Keep existing layouts and add
the interaction layer only:

| Source | Target | Action |
|---|---|---|
| — | spotlight-stack, masonry-flow, contact-sheet, horizontal-filmstrip | Keep |
| HyperUX | `gallery-lightbox` (dialog) | Add interaction, reuse existing grid |

### 3.13 store

Renderer: `module-library/store/public/index.js` (`product-wall`, `product-list`).

| HyperUI source | Target | Action |
|---|---|---|
| Templates → Storefront (home) | `store-featured` (hero + featured products) | Add |
| Marketing → Product Collections (8) | `store-collection` | Add |
| Marketing → Product Cards (16) | `store-grid` | Add |
| Templates → Storefront (product page) | `store-product-detail` | Add |
| Marketing → Carts (6) | `store-cart` (drawer/page) | Add |
| HyperUX | `store-quickview` (dialog) | Add interaction |
| — | product-wall, product-list | Keep |

Data: existing store data model (`products`, `categories`, `cart`, `orders`,
`reviews`). Presentation only; no change to Stripe/checkout logic.

### 3.14 about

Renderer: `module-library/about/public/index.js`.

| HyperUI source | Target | Action |
|---|---|---|
| Marketing → Sections (1) | `about-split` (copy beside lead image) | Implemented |
| Marketing → Sections (2) | `about-wide` (narrow copy beside wide image) | Implemented |
| Marketing → Sections (4) | `about-stacked` (copy above full-width image) | Implemented |
| — | editorial-split, centered-story, image-led, text-only, duo, background | Keep (aliases) |

Data: `eyebrow`, `heading`, `intro`, `body`; repeater `values[]` =
`{title, description}`; image slots `featureImage`, `secondaryImage`.

### 3.15 functional modules (lower priority)

| Module | Renderer layouts | HyperUI use |
|---|---|---|
| booking | centered-card, minimal-inline | Application → Inputs/Forms styling |
| events | layout branch | Application → Cards |
| jobs | role-list | Application → List |
| login | centered-card | Application → Form |

---

## 4. Template extracts → page recipes

A template is a recipe, not a copied page. Stored as:

```json
{
  "id": "saas-landing",
  "name": "SaaS Landing",
  "source": { "library": "hyperui", "template": "saas-landing-page", "license": "MIT" },
  "pages": [
    {
      "id": "home",
      "path": "/",
      "sections": [
        { "module": "base", "layout": "header-classic" },
        { "module": "hero", "layout": "hero-split" },
        { "module": "logo-cloud", "layout": "logo-cloud-grid" },
        { "module": "features", "layout": "feature-grid" },
        { "module": "stats", "layout": "stat-bordered" },
        { "module": "testimonials", "layout": "quote-cards" },
        { "module": "pricing", "layout": "pricing-cards" },
        { "module": "faq", "layout": "faq-accordion" },
        { "module": "cta", "layout": "cta-band" },
        { "module": "base", "layout": "footer-columns" }
      ]
    }
  ]
}
```

### Recipe map

| HyperUI template | Pages | Recipe (module:layout) |
|---|---|---|
| SaaS Landing Page | 1 | base:header-classic → hero:hero-split → logo-cloud:logo-cloud-grid → features:feature-grid → stats:stat-bordered → testimonials:quote-cards → pricing:pricing-cards → faq:faq-accordion → cta:cta-band → base:footer-columns |
| Storefront | 2 | Home: header-classic → hero:hero-product → store:store-featured → store:store-grid → testimonials:quote-cards → cta:cta-band → footer-columns · Product: header-classic → store:store-product-detail → store:store-grid → testimonials → footer-columns |
| Pricing Page | 1 | header-classic → pricing:pricing-featured → pricing:pricing-table → faq:faq-accordion → cta:cta-band → footer-columns |
| Portfolio | 2 | header-minimal → hero:hero-centered → gallery:gallery-grid → about:about-split → contact:contact-split → footer-wide |
| Developer Tool | 1 | header-classic → hero:hero-product → features:feature-split → stats:stat-bordered → pricing:pricing-cards → faq:faq-accordion → cta:cta-band → footer-columns |
| Analytics Dashboard | 5 | Owner-portal recipe (Application components), not a public module recipe |
| Support Inbox | 2 | Owner-portal recipe (Application components) |

**Split rule for extracts:** split a template at semantic landmarks
(`<header>`, `<section>`, `<footer>`) or at heading-level boundaries. Each split
becomes one module layout. If a section has no matching module, either map it to
`cta`/`base`, or create a new module — never inline a one-off page.

---

## 5. HyperUX → interaction hooks

HyperUX patterns are wired once in the public `site.js` and used declaratively by
module HTML via `data-bc-*` attributes. No per-block JS.

| HyperUX pattern | Hook | Used by |
|---|---|---|
| Dialog / Modal | `data-bc-dialog` | gallery lightbox, store quick view, login |
| Dropdown | `data-bc-dropdown` | nav, account menu |
| Tabs | `data-bc-tabs` | pricing toggle, feature tabs |
| Accordion | `data-bc-accordion` | faq |
| Drawer | `data-bc-drawer` | cart drawer, mobile nav |
| Tooltip | `data-bc-tooltip` | pricing feature hints |
| Toast | `data-bc-toast` | add-to-cart, form submit |
| Carousel | `data-bc-carousel` | testimonials, gallery |
| Copy | `data-bc-copy` | share links |
| Theme toggle | existing `data-op-theme-toggle` | owner portal |
| Mobile nav | existing `data-bc-nav-toggle` | base header |

Rule: module HTML only emits hooks; behavior lives in `site.js`. This keeps block
markup liftable from HyperUI with minimal edits.

---

## 6. Retoken / theming rules

When importing a HyperUI block, apply these transforms:

| HyperUI class | ByteCrushed replacement |
|---|---|
| `bg-white`, `bg-gray-50` | `bg-card`, `bg-muted/40` |
| `text-gray-900`, `text-black` | `text-foreground` |
| `text-gray-500` | `text-muted-foreground` |
| `bg-blue-600`, `bg-indigo-600` | `bg-primary` |
| `text-blue-600` | `text-primary` |
| `border-gray-200` | `border-border` |
| `rounded-lg`, `rounded-xl` | `rounded-[var(--radius)]`, `rounded-[var(--card-radius)]` |
| `shadow-sm`, `shadow-md` | `shadow-[var(--shadow-sm)]`, `shadow-[var(--shadow-md)]` |
| `px-4 py-24` section padding | `.bc-section` (`--section-space`) |
| `max-w-7xl mx-auto px-4` | `.bc-container` |
| `<img src>` | `ctx.renderImageSlot(slot, def)` |
| `href` literals | `ctx.resolveModuleHref` + `ctx.isHrefAvailable` |

Also: wrap every section in `<section class="bc-block bc-block-<module>-<variant>" data-bc-source="hyperui:<path>">`.

Compilation: HyperUI is Tailwind v4, the Studio is Tailwind 3. Generated sites are a
separate build, so compile the block classes with a **dedicated Tailwind 4 pass** into
`public/blocks.css` (purged). Link it after `site.css` in `renderPublicDocument` and
serve it from the asset route.

---

## 7. Catalog schema

`blocks/catalog/<module>/<variant>.json`:

```json
{
  "id": "hero-split",
  "moduleId": "hero",
  "name": "Split Hero",
  "description": "Copy on the left, image on the right, dual CTA.",
  "source": {
    "library": "hyperui",
    "category": "marketing/sections",
    "component": "split-with-image",
    "url": "https://www.hyperui.dev/components/marketing/sections/...",
    "commit": "<git-sha>",
    "license": "MIT"
  },
  "tailwind": "v4",
  "interactions": [],
  "data": {
    "fields": ["eyebrow", "heading", "subheading", "primaryCtaLabel", "primaryCtaHref", "secondaryCtaLabel", "secondaryCtaHref"],
    "imageSlots": ["heroImage"],
    "repeaters": []
  },
  "retoken": {
    "bg-white": "bg-card",
    "text-gray-900": "text-foreground"
  }
}
```

`sync-blocks.mjs` consumes catalog + vendored HTML and emits:
`manifest.layouts[]`, `configSchema.layout.options`, `config/defaults.json`,
and the renderer registry entry.

---

## 8. Worked example — CTA band

Catalog: `blocks/catalog/cta/cta-band.json` (source: HyperUI Marketing → CTAs).

Manifest addition:

```json
"layouts": [
  { "id": "cta-band", "name": "CTA Band", "description": "Centered call-to-action band.", "default": true },
  { "id": "cta-split", "name": "CTA Split", "description": "Copy beside an image." }
],
"configSchema": {
  "layout": { "type": "select", "options": ["cta-band", "cta-split"], "default": "cta-band", "label": "Layout" }
}
```

Defaults:

```json
{
  "eyebrow": "Ready to start?",
  "heading": "Build your next site with ByteCrushed",
  "description": "Launch a beautiful, editable website in minutes.",
  "primaryCtaLabel": "Get started",
  "primaryCtaHref": "/contact",
  "secondaryCtaLabel": "",
  "secondaryCtaHref": "",
  "bannerImage": { "url": "", "alt": "" }
}
```

Renderer (`renderSectionHtml`, `type === 'cta-banner'`):

```js
if (layout === 'cta-band') {
  return `<section class="bc-block bc-block-cta-band bc-section bc-section-muted" data-bc-source="hyperui:marketing/ctas">
    <div class="bc-container bc-cta-band">
      ${eyebrow(d.eyebrow)}
      <h2 class="bc-h1">${esc(d.heading)}</h2>
      ${d.description ? `<p class="bc-lead">${esc(d.description)}</p>` : ''}
      ${cta(d)}
    </div>
  </section>`;
}
```

No HyperUX interaction required for this variant.

---

## 9. Findings / gaps / decisions

1. **Layout drift is the blocker.** Manifests declare one layout; renderers support many.
   Fix with the catalog → generated manifest pipeline before adding HyperUI layouts.
2. **No `cta` module exists.** `cta-banner` is rendered but uninstallable. Create
   `module-library/cta/` (HyperUI CTAs/Banners are the perfect source).
3. **Functional modules render themselves.** `store`, `blog`, `gallery`, `contact`
   branch in their own `public/index.js` via `ctx.getModuleLayout`; layout additions
   go there, not `renderSectionHtml`.
4. **HyperUI has no gallery/lightbox.** Keep existing gallery layouts; add HyperUX
   dialog for the lightbox only.
5. **Hero category is implicit.** HyperUI heroes live in Sections/CTAs/Templates.
   If more hero variety is needed, supplement with Tailblocks.
6. **Tailwind v4 vs Studio v3.** Compile block CSS separately; do not upgrade the
   Studio as part of this work.
7. **Interaction JS is ours.** HyperUX patterns must be adapted into `site.js` behind
   `data-bc-*` hooks; do not ship a second framework runtime to client sites.

---

## 10. Build order

1. **Registry foundation** — catalog schema, `sync-blocks`, generated manifests,
   renderer registry, `blocks.css` build. Fix layout drift.
2. **Core 8** — Header, CTA (new module), Features, Pricing, Testimonials, Stats,
   FAQ, Footer. *(CTA, Features, Pricing, Testimonials, Stats, FAQ done; header/footer pending.)*
3. **Store** — Storefront extract → `store-featured`, `store-collection`,
   `store-product-detail`, `store-cart`; HyperUX quick view.
4. **Publishing** — Blog cards → `blog-grid`, `blog-feature`, `blog-list`;
   Contact forms → `contact-split`, `contact-form`, `contact-grid` *(done)*.
5. **Templates** — encode SaaS Landing, Storefront, Pricing Page, Portfolio,
   Developer Tool as recipes.
6. **Interactions** — HyperUX hooks for accordion, tabs, carousel, dialog, drawer.

---

## 11. Implementation status

First vertical slices are in place:

| Module | Layouts | Source |
| --- | --- | --- |
| `cta` (new) | `cta-band`, `cta-split`, `cta-offset`, `cta-centered`, `cta-overlay` | HyperUI marketing/ctas + banners |
| `logo-cloud` (new) | `logo-cloud-grid`, `logo-cloud-titled`, `logo-cloud-panel` | HyperUI marketing/logo-clouds |
| `newsletter` (new) | `newsletter-inline`, `newsletter-centered`, `newsletter-dark` | HyperUI marketing/newsletter-signup |
| `announcement` (new) | `announcement-bar`, `announcement-dismiss`, `announcement-card` | HyperUI marketing/announcements |
| `features` | `feature-grid`, `feature-split`, `feature-steps` | HyperUI marketing/feature-grids |
| `stats` | `stat-bordered`, `stat-icon`, `stat-stacked` | HyperUI marketing/stats + application/stats |
| `testimonials` | `quote-cards`, `quote-rating`, `quote-centered` | HyperUI marketing/testimonials |
| `team` | `team-cards`, `team-profiles`, `team-compact` | HyperUI marketing/team-sections |
| `pricing` | `pricing-cards`, `pricing-featured`, `pricing-table` | HyperUI marketing/pricing |
| `faq` | `faq-accordion`, `faq-divided`, `faq-panel` | HyperUI marketing/faqs |
| `about` | `about-split`, `about-wide`, `about-stacked` | HyperUI marketing/sections |
| `contact` | `contact-split`, `contact-form`, `contact-grid` | HyperUI marketing/contact-forms |

- Catalog entries live in `blocks/catalog/<module>/<layout>.json` and drive the
  manifest `layouts[]` / `configSchema.layout.options` via
  `npm run blocks:sync` (`scripts/sync-blocks.mjs`).
- Old CTA layout ids (`cta-full`, `cta-background`, `cta-minimal`) alias to the
  new layouts in `renderSectionHtml`, so existing projects keep rendering.
- Retired core layout ids (`feature-wall`, `stat-bar`, `quote-wall`, `team-grid`,
  `faq-list`, `editorial-split`, `split-editorial`) also alias to their
  HyperUI-derived replacements; manifests no longer advertise them.
- Announcement dismissal and newsletter submit feedback are implemented in
  `buildSiteJs()` behind `data-bc-*` hooks. Newsletter currently confirms on the
  client; persisting subscribers to the owner portal is still open.
- `renderPublicDocument` links `/blocks.css` and the generator copies
  `blocks/build/blocks.css` when it exists. Build it with `npm run blocks:css`
  once Node/Tailwind CLI are available.
- The new layouts use semantic `bc-*` classes and the generated site CSS, so
  they render without `blocks.css`; the compiled stylesheet remains available
  for raw HyperUI markup added later.
- Logo-cloud repeaters and newsletter benefit lists are persisted through each
  module's owner API (`owner/index.js`), but they have no dedicated React owner
  screen yet. Homepage text is still edited through the inline editor.

