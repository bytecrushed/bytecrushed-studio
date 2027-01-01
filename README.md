# bytecrushed studios V2.0

Unified Next.js agency platform (`bytecrushed.com`, `/portal` Client Owner Portal, and locked-down `/admin` Studio) powered by **Better Auth**, **Drizzle ORM**, **SQLite**, **AES-256-GCM encrypted secrets**, and **Cloudflare Zero Trust Access**.

See [`docs/V2_PLAN.md`](./docs/V2_PLAN.md) for the full 7-phase architecture blueprint and roadmap.

## Requirements

- **Node.js `>= 22.5.0`**

## Quick Start

```bash
# 1. Install workspace dependencies
npm install

# 2. Create .env from .env.example and generate BETTER_AUTH_SECRET & PLATFORM_MASTER_KEY
npm run env:init

# 3. Bootstrap your Super-Admin account
ADMIN_EMAIL=admin@bytecrushed.com ADMIN_PASSWORD=YourStrongPassword123 npm run db:seed-admin

# 4. Run development server (or build & start production)
npm run dev
```

Open `http://localhost:3000`:
- `/` — Custom Dark Studio `bytecrushed.com` marketing & hybrid onboarding
- `/portal` & `/portal/[slug]` — Centralized Mobile-First PWA Owner Portal 2.0 (live side-by-side content editor, E-Commerce 2.0 with Stripe Connect + Shippo + 3-mode UK VAT, granular staff permissions, signed outbound webhooks, Web Push alerts, CSV/JSON exports, Billing & One-Click Zip Buyout)
- `/preview/[slug]` — Passcode-protected client staging preview with 1-click **Approve for Launch**
- `/admin` — Locked-down Admin Studio (`super_admin` + mandatory TOTP 2FA + optional Cloudflare Zero Trust Access)
- `/admin/builder/[slug]` — Multi-Page Section Builder with 0ms live React preview, 7 Deep Style Presets + Fine-Tune knobs, PII-sanitizing site cloning / Agency Templates, and 1-click Build & Launch
- `/admin/domains/[slug]` — Cloudflare Nameserver Control Plane, Resend DNS automation, Turnstile, Web Analytics, R2 30-day off-site backups & Client Staging manager
- `/admin/database/[slug]` — SQLite Table Inspector & 1-click Backup/Restore

## Workspace Packages

- `platform/` — Unified Next.js 15 TypeScript platform (`bytecrushed.com`, `/portal`, `/preview`, `/suspended`, `/admin`)
- `packages/design-system/` — 7 Deep Style Presets + Fine-Tune design tokens
- `packages/blocks/` — 100% bytecrushed Native React blocks across all 22 modules + UK Legal & GDPR (68 curated layouts)
- `packages/recipes/` — 5 UK Industry Starter Recipes (`trade`, `shop`, `salon`, `cafe`, `agency`)
- `packages/site-db/` — Unified per-site Drizzle ORM SQLite schema (`data/site.db`) & PII-sanitizing cloner
- `packages/site-template/` — Standalone plain-JS Next.js App Router scaffold (zero Owner Portal code, Customer `/account`, automatic `/sitemap.xml`, `/robots.txt`, Schema.org JSON-LD, Turnstile & signed webhooks)
- `core/cloudflare/` — Cloudflare Zones/NS/SSL/Tunnel/Turnstile/Analytics, Resend DNS automation & AWS SigV4 R2 client
- `core/generator/` — Standalone client site generator, PII-sanitizing cloner, background Next.js builder & One-Click Buyout ZIP exporter
- `core/hosting/` — Smart VPS process manager (always-on paying live sites, 15-min auto-sleep + wake-on-visit for draft/staging sites)

## Running Tests

```bash
npm run build
npm test
```
