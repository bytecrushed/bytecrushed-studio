# ByteCrushed Studio V2.0 — Complete Architecture Blueprint & Roadmap

> This is the **complete, finalized V2.0 specification** incorporating every architectural, commercial, UX, UK e-commerce, Cloudflare, and operational decision. V2.0 is a **clean slate** — all legacy V1 code (`owner.css`/`owner.js`, `inline-edit.js`, monolithic `server.js`, HTML template-string renderers) and old test projects will be purged.

---

## 1. Complete Decision Register

### Platform, Accounts & Business Model
| Area | Finalized Decision |
|---|---|
| **Platform Architecture** | **One unified ByteCrushed Next.js app** serving `/` (custom `bytecrushed.com`), `/portal` (Client Owner Portal), and `/admin` (locked-down Studio Builder & Ops). |
| **`bytecrushed.com` Identity** | **Dark Studio / High-Craft Tech** (deep obsidian surfaces, crisp borders, vibrant client portfolio previews). |
| **Client Onboarding** | **Hybrid:** Self-serve checkout on `bytecrushed.com` for fixed starter packages + enquiry/quote flow + 1-click **Claim & Activate** link for custom & e-commerce builds. |
| **Account System** | **Better Auth + Drizzle ORM + SQLite** (£0 forever, zero vendor lock-in). Powers `bytecrushed.com`, `/portal`, and `/admin` (`super_admin`, `client_owner`, `client_staff`), and is reused cleanly inside generated client sites for `/login` & `/account`. |
| **Subscription Billing** | Built into V2.0 via **Stripe Subscriptions + Stripe Billing Portal**. Unpaid flow: **14-day grace period** with Stripe retries → lock `/portal` edits → suspend live site to a polite holding page if still unpaid. |
| **One-Click Zip Buyout** | Built into V2.0: instant download of clean standalone Next.js zip (with R2 images auto-bundled into `public/uploads/` and zero portal code), immediate `/portal` access revocation, and a **14-day live hosting grace period** for zero-downtime DNS migration. |

### Owner Portal 2.0 (`/portal` PWA) & Database Control
| Area | Finalized Decision |
|---|---|
| **Portal URL & Packaging** | **ByteCrushed URL only (`/portal`)** — never packaged inside generated sites or handoff zips. |
| **Mobile Experience** | **Mobile-first installable PWA** (pin to phone home screen, mobile bottom nav, fast order/booking management). |
| **Notifications** | Branded **Resend emails + free PWA Push Notifications** (standard Web Push API) for new orders, bookings, and enquiries. |
| **Editing & Publishing UX** | **Content-only guardrails** (layouts, sections & Style Presets stay locked to `/admin`). Structured React forms with **live side-by-side preview** of unsaved changes + single **Save & Update Live** button (Blog retains Draft / Scheduled / Published). |
| **Portal UI Stack** | **TanStack Query, TanStack Table, React Hook Form + Zod, Recharts, Sonner toasts, Radix AlertDialog, `cmdk` (`⌘K`)**, and a shared **Media Picker**. |
| **Team / Staff Permissions** | **Granular per-module permissions** — site Owners tick exact modules each staff member can access (`store`, `blog`, `booking`, `contact`, `content`, `analytics`, etc.); billing, Stripe & buyout remain Owner-only. |
| **Portal ↔ Site Sync** | **Direct server-side SQLite access** (`projects/<slug>/data/site.db`) + Next.js `/api/revalidate` ping — zero admin/management API routes inside client sites or zips. |
| **Database UI** | `/admin` gets **full SQLite Table Inspector + Backup/Restore**; `/portal` gets **safe CSV/JSON exports + backup status**. |

### Generated Sites, Native Design System & Section Builder
| Area | Finalized Decision |
|---|---|
| **Generated Site Stack** | **Next.js App Router (Plain JavaScript + Tailwind CSS)** + **Drizzle ORM + single-file SQLite (`data/site.db`)**. |
| **Block System** | **100% ByteCrushed Native unified `shadcn/ui` + `motion` block library** (~60–80 curated unified blocks across all 22 modules, £0 third-party licensing). |
| **Section Builder** | **True Multi-Page Section Builder** in `/admin` — create unlimited custom pages, stack any blocks on any page (alongside `/shop`, `/blog`, `/book`, `/account`), with **0ms instant React preview** and abstracted background Next.js builds. |
| **Style Presets** | **7 Deep Style Presets** (*Swiss Minimal*, *Luxury Editorial*, *Warm Organic*, *Modern SaaS*, *Bold Brutalist*, *Dark Studio*, *Boutique Retail*) + optional **Fine-Tune Knobs** in `/admin` (palette, font pairing, corner radius, border weight, shadow depth, motion speed, light/dark). |
| **Fast Demo Creation** | **UK Industry Starter Recipes** (Local Trade, Boutique Shop, Salon/Booking, Cafe, Agency) with clean UK English starter copy + **1-click Duplicate Site & Save as Agency Template** (auto-strips client orders, users, enquiries & secrets). |
| **UK Legal & GDPR** | **Built-in UK Legal & GDPR Compliance module** — pre-filled editable Privacy Policy, Terms & Conditions, and Returns/Refunds templates + optional UK GDPR cookie consent banner (with standard non-legal-advice disclaimer). |

### E-Commerce 2.0, Cloudflare Control Plane & Agency Ops
| Area | Finalized Decision |
|---|---|
| **Commerce Engine** | **Stripe-First + Shippo API** on unified SQLite `data/site.db` (zero Shopify fees, zero Postgres/Redis servers). |
| **Client Stripe Onboarding** | **Stripe Connect Standard (1-click OAuth)** inside `/portal` — 3-minute phone-friendly onboarding, payouts direct to client's bank, compatible with Stripe's official mobile app, and standard Stripe key drop-in on zip handoff. |
| **UK VAT & Tax** | **3-mode per-store tax setting:** `Not VAT Registered` (£0) / `UK VAT Inclusive` (20% inc. VAT pricing & invoice breakdown) / `Stripe Tax Automatic` (UK/EU/international). |
| **Shipping & Fulfilment** | **Dual shipping mode:** Simple flat/tiered/free-over-£X rules + **Click & Collect** alongside optional **Shippo** live carrier quotes (Royal Mail, DPD, Evri, UPS/DHL) & 1-click label printing + tracking emails in `/portal`. |
| **Checkout & Returns** | **Frictionless Guest Checkout** + 1-click post-purchase account creation (auto-links past verified-email orders to `/account`), **30-min abandoned unpaid checkout cleanup**, and in-`/account` **Request Return** flow with 1-click approval & Stripe refund in `/portal`. |
| **Cloudflare Control Plane** | Nameserver-delegated zone management in `/admin`: **Web DNS (`@`, `www`) + Tunnel Ingress + SSL Full (Strict)/HSTS/WAF/Rate Limits + per-domain Resend DKIM/SPF/DMARC on `send.<domain>` + R2 custom media CDN (`cdn.`) + Turnstile + Cloudflare Web Analytics**. Apex `@` mail switches to **bytecrushed Business Email** (OpenSRS white-label IMAP/SMTP + branded webmail at `webmail.bytecrushed.com`) after automated IMAP pre-sync, with DNS snapshots and a hidden super-admin override to preserve external MX for rare exceptions. |
| **Media & Off-Site Backups** | **Cloudflare R2** for hosted media, private expiring signed digital download URLs, and automated 30-day off-site `site.db` backups; **auto-bundles images into `public/uploads/` on zip buyout**. |
| **Client Staging & VPS Ops** | **Passcode-protected staging URLs** (`preview.bytecrushed.com/<slug>`) with 1-click **Client Approve for Launch** sign-off. **Paying live sites stay always-on** (0ms cold start); **draft/staging/demo sites auto-sleep after 15 min idle** and wake on visit. |
| **Admin Security** | **Defense-in-depth:** Mandatory 2FA on `super_admin` + **AES-256-GCM encrypted secrets** at rest in `bytecrushed.db` (`PLATFORM_MASTER_KEY`) + **Cloudflare Zero Trust Access** lock on `/admin`. |

---

## 2. System Architecture

```mermaid
flowchart TB
    subgraph Platform["Unified ByteCrushed Next.js Platform"]
        PubWeb["bytecrushed.com (/)\nDark Studio Marketing + Hybrid Onboarding"]
        Portal["Client Portal (/portal — PWA)\nTanStack + Live Preview + Push + Billing"]
        Admin["Locked Admin Studio (/admin)\nMulti-Page Builder + DB Inspector + CF Control\n(2FA + Cloudflare Zero Trust Access)"]
        Auth["Better Auth + Stripe Billing\nAES-256 Secrets (bytecrushed.db)"]
    end

    subgraph Edge["Cloudflare Edge (Client NS-Delegated Zones)"]
        DNS["Auto DNS\nWeb + Resend DKIM/SPF + R2 CDN"]
        Sec["SSL Strict + WAF + Rate Limits\nTurnstile + Web Analytics"]
        R2["Cloudflare R2\nMedia + Signed Downloads + 30d Backups"]
        Tunnel["Cloudflare Tunnel\nLive Sites + preview.bytecrushed.com"]
    end

    subgraph Hosted["Hosted Client Sites (Next.js App Router — Plain JS)"]
        SiteApp["Client Next.js App\n22 Native shadcn/ui + Motion Modules\n(Always-On Live / Auto-Sleep Drafts)"]
        SiteDB["Unified SQLite (data/site.db)\nDrizzle ORM (Content, Store, Auth, Ops)"]
    end

    subgraph APIs["External API Integrations"]
        Stripe["Stripe Connect Standard\nCheckout, 3-Mode UK Tax, Invoices, Subs"]
        Shippo["Shippo API\nRoyal Mail, DPD, Evri Rates & Labels"]
        Resend["Resend\nPer-Domain Mail + Audiences"]
        Cal["Google Calendar / Cal.com\n+ .ics Invites"]
        Hooks["Signed Outbound Webhooks\nZapier / Make / Slack / CRM"]
    end

    PubWeb --> Auth
    Portal --> Auth
    Admin --> Auth
    Admin --> DNS
    Admin --> Sec
    Portal -- "Direct Drizzle read/write +\n/api/revalidate ping" --> SiteDB
    Portal --> SiteApp
    Tunnel --> SiteApp
    SiteApp --> SiteDB
    SiteApp --> R2
    SiteApp --> Stripe
    SiteApp --> Shippo
    SiteApp --> Resend
    SiteApp --> Cal
    SiteApp --> Hooks
    Portal -. "Zip Buyout: R2 -> public/uploads/\n+ 14d grace + revoke /portal" .-> R2
```

---

## 3. Target Repository Layout (Post-V1 Purge)

```text
bytecrushed-studio/
├── platform/                  # Unified ByteCrushed Next.js app (/, /portal, /admin)
│   ├── src/app/
│   │   ├── (marketing)/       # Custom Dark Studio bytecrushed.com + hybrid onboarding
│   │   ├── portal/            # Centralized Client Owner Portal (mobile-first PWA + Push)
│   │   ├── admin/             # Locked Studio Builder, DB Inspector, CF Control, Templates
│   │   └── api/               # Better Auth, Billing/Buyout, Portal CRUD, Push, Admin ops
│   └── src/db/                # Platform Drizzle schema (data/bytecrushed.db) + AES-256 vault
├── packages/
│   ├── design-system/         # 100% ByteCrushed Native shadcn/ui + Motion tokens & 7 Style Presets
│   ├── blocks/                # ~60–80 unified React blocks across all 22 modules + Legal/GDPR
│   ├── recipes/               # UK Industry Starter Recipes (Trade, Shop, Salon, Cafe, Agency)
│   ├── site-db/               # Shared Drizzle schema & migrations for per-site data/site.db
│   └── site-template/         # Clean plain-JS Next.js App Router scaffold (zero portal code)
├── core/
│   ├── generator/             # Site generator, background Next.js builder, cloning & Zip Buyout
│   ├── cloudflare/            # Nameserver zone manager, DNS, Tunnel, WAF, Turnstile, R2, Analytics
│   └── hosting/               # Always-on live / auto-sleep draft manager, systemd, R2 backups
├── projects/                  # Hosted client site directories (gitignored in production)
└── docs/
    └── V2_PLAN.md             # This specification
```

---

## 4. Unified Data Architecture

### A. Platform Database (`data/bytecrushed.db`)
- **Identity & Access (Better Auth):** `users`, `sessions`, `accounts`, `verifications`, `two_factor`, `push_subscriptions` (PWA Web Push endpoints).
- **Granular Client Access:** `site_memberships` (`site_id`, `user_id`, `role: owner | staff`, `permissions_json` — e.g. `["store","blog","bookings","contact","content","analytics"]`).
- **Sites, Staging & Lifecycle:** `sites` (`slug`, `name`, `status: draft | staging | active | past_due | suspended | buyout_grace | handed_off`, `staging_passcode_hash`, `approved_for_launch_at`, `approved_by_user_id`, `plan_tier`, `stripe_customer_id`, `stripe_subscription_id`, `past_due_since`, `buyout_paid_at`, `buyout_grace_ends_at`, `is_template`, `port`).
- **Cloudflare & Encrypted Vault:** `site_domains` (`zone_id`, `domain`, `nameservers_json`, `ns_verified_at`, `resend_domain_id`, `turnstile_site_key`, `analytics_site_tag`), `site_secrets` (AES-256-GCM encrypted per-site Stripe Connect account ID, Shippo token, Google Calendar/Cal.com OAuth tokens).
- **Operations:** `deployments`, `backups` (R2 object keys + timestamps), `claim_tokens`, `audit_logs`.

### B. Per-Site Unified Database (`projects/<slug>/data/site.db`)
Every generated Next.js site stores **100% of its state** in one portable SQLite file via Drizzle ORM:
- **Multi-Page Site & Content:** `site_settings`, `theme_config` (style preset + fine-tune knobs), `pages` (`slug`, `title`, `seo_meta`, `nav_order`, `visible`), `page_sections` (`page_id`, `module_id`, `layout_id`, `sort_order`, `data_json`), `legal_docs` (Privacy, Terms, Returns, Cookie banner settings), `media_assets`.
- **Commerce:** `products`, `product_variants`, `orders` (`customer_id`, `fulfilment_type: shipping | click_and_collect`, `tax_mode`, `status: awaiting_payment | paid | shipped | completed | return_requested | cancelled | refunded`, `return_reason`, `expires_at`), `order_items`, `shipments` (Shippo rate/label/tracking), `shipping_zones`, `discounts`, `reviews`, `store_settings`.
- **Customer Accounts (Better Auth):** `customers`, `customer_sessions`, `customer_verifications`, `customer_addresses`.
- **Functional Modules:** `blog_posts`, `gallery_items`, `bookings`, `booking_services`, `events`, `event_rsvps`, `jobs`, `job_applications`, `contact_submissions`, `newsletter_subscribers`.
- **Integrations:** `outbound_webhooks`, `webhook_deliveries`.

---

## 5. Unified ByteCrushed Native Design System

- **Single Token Grammar:** Pure `shadcn/ui` primitives + Tailwind CSS variables (`--background`, `--surface`, `--foreground`, `--primary`, `--accent`, `--border`, `--radius`, `--border-width`, `--shadow-*`, `--section-y`, `--font-display`, `--font-body`, `--motion-curve`).
- **7 Deep Style Presets** (+ optional `/admin` Fine-Tune Knobs):
  1. **Swiss Minimal** — Crisp hairline rules, generous grid whitespace, sharp geometry, neo-grotesk type.
  2. **Luxury Editorial** — Display serif headlines, stone/ivory surfaces, tall asymmetric proportions, subtle motion.
  3. **Warm Organic** — Soft earth palettes, generous rounded corners, tactile surfaces, humanist typography.
  4. **Modern SaaS** — Subtle glass/gradient highlights, layered elevated cards, crisp icons, clean bento grids.
  5. **Bold Brutalist** — Thick borders, hard offset shadows, oversized display headings, high-contrast accents.
  6. **Dark Studio** — Deep obsidian surfaces, luminous hairline borders, radial glows, monospace metadata.
  7. **Boutique Retail** — Commerce-first hierarchy, full-bleed product photography frames, high-trust badges.
- **~60–80 Curated Unified Blocks** across all **22 modules + Legal/GDPR**, respecting `prefers-reduced-motion` and rendering cleanly inside both `/admin` (0ms instant preview), `/portal` (live side-by-side preview), and standalone Next.js client sites.

---

## 6. Phased V2.0 Implementation Roadmap

```mermaid
flowchart LR
    P1["Phase 1\nClean Slate, Platform\n& bytecrushed.com"] --> P2["Phase 2\nDesign System, Builder\n& Next.js Generator"]
    P2 --> P3["Phase 3\nOwner Portal 2.0\n(PWA + Push + DB UI)"]
    P1 --> P4["Phase 4\nCloudflare NS Control\nPlane, R2 & Staging"]
    P3 --> P5["Phase 5\nE-Commerce 2.0\n(Stripe Connect + Shippo)"]
    P4 --> P5
    P3 --> P6["Phase 6\nModule APIs &\nOutbound Webhooks"]
    P4 --> P6
    P5 --> P7["Phase 7\nBilling, Zip Buyout,\nSEO & Hardening"]
    P6 --> P7
```

### Phase 1 — Clean Slate, Security Core & Custom `bytecrushed.com`
- Purge all V1 legacy code (`owner.css`, `owner.js`, `inline-edit.js`, monolithic generator, old test projects).
- Scaffold unified Next.js platform (`/`, `/portal`, `/admin`) with Drizzle ORM (`bytecrushed.db`) and **AES-256-GCM secret vault** (`PLATFORM_MASTER_KEY`).
- Integrate **Better Auth** (email/password, verification, password reset, mandatory 2FA on `super_admin`, granular `site_memberships`) + Cloudflare Zero Trust Access header verification on `/admin`.
- Build custom **Dark Studio `bytecrushed.com`** (hero, portfolio showcase, transparent UK pricing, hybrid starter-package checkout + custom enquiry form, 1-click **Claim & Activate** route).
- **Exit criteria:** Buyers sign up on `bytecrushed.com`, Owners/Staff sign into `/portal`, and locked-down `/admin` passes 2FA + Zero Trust checks.

### Phase 2 — ByteCrushed Native Design System, Multi-Page Builder & Next.js Generator
- Build `packages/design-system` (7 Deep Style Presets + Fine-Tune knobs + `motion` primitives), `packages/blocks` (~60–80 unified React blocks across all 22 modules + UK Legal/GDPR module), and `packages/recipes` (5 UK Industry Starter Recipes).
- Build `packages/site-db` (unified Drizzle schema for `data/site.db`) and `packages/site-template` (plain-JS Next.js App Router scaffold with zero portal code).
- Build **`/admin` Multi-Page Section Builder** (unlimited custom pages, 0ms instant React preview, 1-click **Duplicate Site / Save as Agency Template** with automatic client-data sanitization, and abstracted background Next.js builds).
- Build **`core/hosting/` process manager**: **always-on** for paying live sites, **auto-sleep after 15 min idle + wake-on-visit** for draft/staging/demo sites.
- **Exit criteria:** Admin spins up a UK industry demo in 60 seconds, customises multi-page layouts & Style Presets at 0ms, clones sites safely, and launches running standalone Next.js sites cleanly.

### Phase 3 — Owner Portal 2.0 (Centralized Mobile-First PWA `/portal`)
- Build `/portal` with **TanStack Query, TanStack Table, React Hook Form + Zod, Recharts, Sonner, Radix AlertDialog, `cmdk` (`⌘K`)**, and shared **Media Picker**.
- Implement **content-only structured forms + live side-by-side preview + Save & Update Live** for all 22 modules + Legal/GDPR docs (Blog retains Draft / Scheduled / Published).
- Enforce **granular per-module staff permissions** and wire direct server-side Drizzle read/write to `projects/<slug>/data/site.db` + Next.js `/api/revalidate`.
- Ship **PWA manifest, service worker, mobile bottom nav**, and **free Web Push Notifications** + Resend emails for new orders, bookings, and enquiries.
- Ship **Admin SQLite Table Inspector + Backup/Restore** in `/admin` and **safe CSV/JSON exports + backup status** in `/portal`.
- **Exit criteria:** Clients install `/portal` on their phone, invite staff with exact module permissions, receive push alerts, and edit live content with instant preview and zero layout risk.

### Phase 4 — Cloudflare Nameserver Control Plane, R2 & Client Staging
- Build `/admin` **Cloudflare Domain Manager**: create Zone (with external DNS snapshot & import) → display NS records → verify NS delegation → auto-provision `@`/`www` CNAMEs, Tunnel ingress, SSL Full (Strict), HSTS, WAF & rate limits, Resend on `send.<domain>`, and staged OpenSRS Business Email DNS (super-admin external-MX override available). *(Cloudflare Email Routing remains skipped.)*
- Automate **per-domain Resend verification** (create Resend domain, insert DKIM/SPF/DMARC into Cloudflare Zone, verify sending domain).
- Wire **Cloudflare R2** media CDN (`cdn.<domain>`), private expiring signed download URLs, and scheduled **30-day off-site `site.db` backups** + 1-click restore.
- Auto-provision **Cloudflare Turnstile** widget keys and **Cloudflare Web Analytics** beacons.
- Ship **passcode-protected staging URLs** (`preview.bytecrushed.com/<slug>`) with the 1-click **Client Approve for Launch** workflow.
- **Exit criteria:** Clients review & approve on a private staging URL, point 2 nameservers, and go live with HTTPS, verified branded email, R2 CDN, Turnstile, off-site backups, and analytics automatically.

### Phase 5 — E-Commerce 2.0 (`Stripe Connect Standard` + `Shippo` + Unified Accounts)
- Wire **1-click Stripe Connect Standard OAuth** inside `/portal` (phone-friendly onboarding + compatible with Stripe's official mobile app).
- Implement **3-mode UK tax** (`Not VAT Registered` / `UK VAT Inclusive` / `Stripe Tax Automatic`), **Stripe Invoices**, Apple Pay / Google Pay / Klarna, Subscriptions, and signed webhooks.
- Implement **Dual Shipping** (Simple UK/International/Free-over-£X rules + **Click & Collect**) + optional **Shippo** live Royal Mail/DPD/Evri quotes, 1-click label printing, tracking numbers, and "Order Shipped" emails.
- Implement **Guest Checkout** + 1-click post-purchase account creation (auto-linking verified-email past orders), **30-min abandoned unpaid checkout cleanup**, and **Customer `/account`** (Order History, Live Tracking, R2 Signed Digital Downloads, Saved Addresses, Forgot Password, 2FA, and **Request Return** → 1-click approve & Stripe refund in `/portal`).
- Build the complete **`/portal` Commerce Workspace** (TanStack orders table, slide-over order/shipping/return drawer, product/variant/media editor, discounts, reviews, Recharts revenue dashboard).
- **Exit criteria:** Full UK e-commerce flow verified end-to-end across VAT modes, Simple + Shippo shipping, Click & Collect, returns/refunds, and direct payouts to the client's Stripe account.

### Phase 6 — Module API Overhauls & Outbound Webhooks
- **Newsletter:** Wire to **Resend Audiences** + double opt-in + subscriber management in `/portal`.
- **Booking:** Wire **Google Calendar / Cal.com** two-way sync, `.ics` attachments, automated reminders, and optional Stripe deposit checkout.
- **Contact & Jobs:** Add **Cloudflare Turnstile**, R2 CV uploads, and TanStack hiring/enquiry pipelines.
- **Events & Blog:** Add Stripe event ticketing, upgraded Plate.js editor with Media Picker, and R2 WebP delivery.
- **Cross-Module Outbound Webhooks:** Signed JSON webhooks with retry & delivery log (`order.paid`, `order.return_requested`, `booking.created`, `contact.submitted`, `newsletter.subscribed`, `user.registered`, `job.applied`) for Zapier, Make, Slack, and CRMs.
- **Exit criteria:** Every functional module runs on real APIs, Turnstile protection, and signed outbound webhooks.

### Phase 7 — Self-Serve Billing, One-Click Zip Buyout, SEO & Launch Hardening
- **Platform Billing & Grace Lifecycle:** Stripe Subscriptions + Billing Portal on `bytecrushed.com` / `/portal`, automated **14-day unpaid grace period** (`past_due` → lock `/portal` edits → polite suspended holding page).
- **One-Click Zip Buyout:** Client pays buyout fee → exporter bundles clean standalone Next.js app + `data/site.db` + downloads all R2 images into `public/uploads/` (rewriting URLs locally) + generates `README.md` & `.env.example` (standard Stripe key guide) → revokes `/portal` immediately → runs **14-day live hosting grace period** before clean Tunnel/process removal.
- **Analytics & Technical SEO:** Embedded **Cloudflare Web Analytics** (plus optional Plausible/Umami) in `/portal` Overview; automatic `sitemap.xml`, `robots.txt`, and JSON-LD (`Product`, `Article`, `Event`, `JobPosting`, `LocalBusiness`).
- **Launch Hardening:** Full automated E2E suite verifying platform auth, granular permissions, buyout zip boot-from-scratch, auto-sleep/wake, mocked Stripe/Shippo/Cloudflare/Resend flows, and security checklist.
- **Exit criteria:** Complete commercial UK web agency platform ready for recurring managed hosting and self-serve zip buyouts.
