# ByteCrushed Studio V2.0

Unified Next.js agency platform (`bytecrushed.com`, `/portal` Client Owner Portal, and locked-down `/admin` Studio) powered by **Better Auth**, **Drizzle ORM**, **SQLite**, **AES-256-GCM encrypted secrets**, and **Cloudflare Zero Trust Access**.

See [`docs/V2_PLAN.md`](./docs/V2_PLAN.md) for the full 7-phase architecture blueprint and roadmap.

## Requirements

- **Node.js `>= 22.5.0`**

## Quick Start

```bash
# 1. Install workspace dependencies
npm install

# 2. Configure environment variables
cp .env.example .env

# 3. Bootstrap your Super-Admin account
ADMIN_EMAIL=admin@bytecrushed.com ADMIN_PASSWORD=YourStrongPassword123 npm run db:seed-admin

# 4. Run development server (or build & start production)
npm run dev
```

Open `http://localhost:3000`:
- `/` — Custom Dark Studio `bytecrushed.com` marketing & hybrid onboarding
- `/portal` — Centralized Client Owner Portal (requires ByteCrushed account)
- `/admin` — Locked-down Admin Studio (requires `super_admin` + mandatory TOTP 2FA + optional Cloudflare Zero Trust Access)
- `/admin/builder/[slug]` — Multi-Page Section Builder with 0ms live React preview, 7 Deep Style Presets + Fine-Tune knobs, PII-sanitizing site cloning / Agency Templates, and 1-click Build & Launch

## Workspace Packages

- `platform/` — Unified Next.js 15 TypeScript platform (`bytecrushed.com`, `/portal`, `/admin`)
- `packages/design-system/` — 7 Deep Style Presets + Fine-Tune design tokens
- `packages/blocks/` — 100% ByteCrushed Native React blocks across all 22 modules + UK Legal & GDPR (68 curated layouts)
- `packages/recipes/` — 5 UK Industry Starter Recipes (`trade`, `shop`, `salon`, `cafe`, `agency`)
- `packages/site-db/` — Unified per-site Drizzle ORM SQLite schema (`data/site.db`) & PII-sanitizing cloner
- `packages/site-template/` — Standalone plain-JS Next.js App Router scaffold (zero Owner Portal code)
- `core/generator/` — Standalone client site generator, cloner, and background Next.js builder
- `core/hosting/` — Smart VPS process manager (always-on paying live sites, 15-min auto-sleep + wake-on-visit for draft/staging sites)

## Running Tests

```bash
npm run build
npm test
```
