# utrdtrutr

Standalone Node.js website application with zero external runtime dependencies.

## Requirements

- **Node.js `>= 22.5.0`** (uses built-in `node:sqlite`, `node:http`, and `node:crypto`).

## Quick Start

```bash
# Copy the environment template and set your secrets
cp .env.example .env

# Start the server (no npm install required)
npm start
```

- Public website: `http://localhost:4300/`
- Owner portal: `http://localhost:4300/manage`
- Health check: `http://localhost:4300/health`

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `PORT` | No | HTTP port to listen on (default: `4300`). |
| `SESSION_SECRET` | Recommended | Secret used to sign owner session cookies. |
| `RESEND_API_KEY` | Optional | Resend API key for transactional emails (falls back to console logs if omitted). |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address for Resend emails. |
| `STRIPE_SECRET_KEY` | Optional | Stripe secret key (`sk_live_...` / `sk_test_...`) to enable card checkout. |
| `STRIPE_WEBHOOK_SECRET` | Optional | Stripe webhook signing secret (`whsec_...`) for `/api/public/store/webhook`. |
| `STRIPE_CURRENCY` | Optional | ISO currency code for Stripe Checkout (default: `gbp`). |

## Data & Backups

Back up the following paths regularly:

- `data/site.db` — SQLite database (WAL mode) storing store products, inventory, orders, discounts, and reviews and user accounts, sessions, and 2FA challenges.
- `data/*.json` — Module content and site configuration.
- `public/uploads/` — Uploaded media files.
- `project.json` — Site settings and module configuration.

## Production Deployment

Run behind an HTTPS reverse proxy or tunnel (such as Cloudflare Tunnel, Caddy, or Nginx) that forwards `X-Forwarded-Proto: https`. Session cookies automatically set the `Secure` attribute when served over HTTPS.
