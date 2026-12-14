# blocks/ — HyperUI → ByteCrushed block pipeline

This directory turns vendored HyperUI HTML into installable ByteCrushed modules.

```
blocks/
├── vendor/hyperui/        # pinned upstream HTML (pristine, MIT)
│   ├── examples/          #   marketing/ application/ templates/ neobrutalism/
│   ├── LICENSE
│   ├── VENDOR.md
│   └── source.json        #   commit pin + metadata
├── catalog/               # ByteCrushed mapping: variant -> module layout (added per module)
├── custom/                # components we own outright (only if upstream has no fit)
└── README.md
```

## Pipeline

```
vendor HTML
   │  scripts/fetch/sync-blocks (catalog rules)
   ▼
catalog entry + retoken + placeholders
   │  sync-blocks
   ▼
module-library/<id>/ (manifest layouts, defaults, public render)
   │  build-blocks-css (Tailwind 4 pass, purged)
   ▼
public/blocks.css  +  generated site / preview iframe
```

## Principles

- **Vendored is pristine.** Never hand-edit `vendor/`. Edit the transform
  (catalog rules) or `custom/`.
- **One layout = one catalog entry.** The catalog feeds `manifest.layouts[]`,
  `configSchema.layout.options`, and the renderer registry.
- **Sections are HTML, not React.** Modules render server-side HTML; the Studio
  previews them in an iframe. No React port of any section.
- **Tokens only.** Retoken palette classes to `hsl(var(--...))` / semantic
  Tailwind names so every block honors project themes and dark mode.
- **Attribution.** HyperUI is MIT (Mark Mead). Keep `blocks/vendor/hyperui/LICENSE`
  and record the source in each catalog entry.

## Updating upstream

```bash
./scripts/vendor-hyperui.sh
```

Then re-run `sync-blocks` and review the diff. Because vendored files are pristine,
upstream changes are easy to see and adopt.
