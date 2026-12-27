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

## Running Tests

```bash
npm run build
npm test
```
