# ByteCrushed Studio — Architecture & Developer Guide

## Overview

ByteCrushed Studio is a private, internal website development, assembly, management, and preview platform. Every generated website is a **standalone Node.js application** with two connected sides:

1. **Public Website (`/`)**: Visitor-facing pages, navigation, forms, blog, and gallery.
2. **Owner Management Interface (`/manage`)**: Protected management portal where the website owner edits content, manages navigation, and operates installed modules.

## Unified Base + Integrated Module Architecture

- **`base` (Required)**: Provides the global website shell, responsive Header, Navigation, Branding, and Footer (`module-library/base/`).
- **Optional Modules (`pages`, `contact`, `blog`, `gallery`)**: Declare `"dependencies": ["base"]` and integrate directly into `base` for navigation, public route matching, and owner portal registration.

### Module Structure

Every module in `module-library/<id>/` follows the two-sided contract:

- `manifest.json` — Metadata, dependencies, entry points, editable content definitions, and declared files.
- `public/index.js` — Visitor-facing rendering and public API handlers.
- `owner/index.js` — Owner-facing management UI and protected API handlers.
- `shared/service.js` — Shared data model and persistence operations reading/writing `data/<module-id>.json`.
- `config/defaults.json` — Default structured content seeded on first run.

## Developer Modification Protection

When modules are copied or websites are regenerated, `core/module-engine` and `core/website-generator` track SHA-256 checksums in `.studio-manifest.json`. If a developer edits any generated file directly (via IDE or Studio's Developer Access), subsequent rebuilds **never silently overwrite** those changes.

## Running ByteCrushed Studio

```bash
npm run build:frontend   # Build React + Tailwind + shadcn/ui frontend
npm start                # Start ByteCrushed Studio on http://localhost:4100
```

## Running Tests

```bash
npm test
```
