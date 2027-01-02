# Projects and plans

Every website or app we host is a **project** (a `sites` row) with a `project_kind` of `builder` or `custom`.
Both kinds must belong to a customer account (an owner membership, or a pending claim link).

## Builder projects

- One plan, "Bytecrushed Website", plus optional add-ons (`store`, `booking`, `events`, `blog`, `jobs`).
- The monthly price, buyout price and `sites.plan_tier` are **computed** from the add-ons and email seats
  (`platform/src/lib/plan.ts`). Nobody can set a builder price. `plan_tier` is a legacy, derived column.
- **Only Bytecrushed staff change add-ons** (`PUT /api/admin/sites/[slug]/addons`). Customers send a request
  (`POST /api/portal/sites/[slug]/addons`) that staff approve by enabling the add-on.
- Enabling an add-on updates the Stripe subscription item, the Workspace capabilities, and adds the module's
  public page and starter content to the site (`platform/src/lib/addon-pages.ts`). Existing pages are never changed.
  Disabling an add-on hides its Workspace tab but leaves pages and content in place.
- Live Stripe item sync needs a monthly recurring Stripe price ID per add-on. Set them in Admin → Settings → Stripe →
  "Advanced & Stripe Connect" (or via `STRIPE_ADDON_<ID>_PRICE_ID` env vars). Without them, Stripe is simulated.
- Going live still needs staff approval.

## Custom projects

- Monthly, setup and buyout prices and a customer-facing note are set only by staff
  (`PUT /api/admin/sites/[slug]/billing`). Customers cannot change plan controls.
- Created with `POST /api/admin/apps` (owner email required) or by converting a builder project.
- Buyout works the same way but needs a staff-set buyout price. The download is a `handoff.tar.gz` with the source,
  `data/` and an environment template (never secrets).

## Converting builder to custom

`POST /api/admin/sites/[slug]/convert` with `{ confirm: "<slug>", monthlyGbp, setupGbp, buyoutGbp }`.
One-way: the builder runtime stops, the project is registered as a custom app, and pricing becomes staff-controlled.
Files, data, domains and the owner account are kept.
