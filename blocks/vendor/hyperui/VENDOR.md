# Vendored: HyperUI

This directory contains the upstream HyperUI component corpus, vendored so it is
part of the ByteCrushed codebase and available offline.

- Source: https://github.com/markmead/hyperui
- Commit: `01d8d6d95a86c2a854d1cec2818bdfd5890b2380`
- License: MIT (see `LICENSE`, copyright Mark Mead)
- Contents: `examples/` — 660 `.html` files across `marketing`, `application`,
  `templates`, and `neobrutalism`. Every variant is plain HTML with Tailwind v4
  classes; many have a `-dark.html` twin.

## Rules

1. **Vendored files are pristine upstream.** Do not hand-edit them. Keeping them
   untouched is what makes updates (`scripts/vendor-hyperui.sh`) safe.
2. **ByteCrushed changes go in the transform layer:** `blocks/catalog/**` records
   which variant maps to which module layout, plus the retoken/placeholder rules.
3. **True customizations** (a component we own outright) go in `blocks/custom/**`,
   not here.
4. Every adopted layout must keep its MIT attribution. See the root `NOTICE`
   convention in `blocks/README.md`.

## Updating

```bash
./scripts/vendor-hyperui.sh
```

The script does a shallow sparse clone of `public/examples` at `main`, replaces
`examples/`, re-copies `LICENSE`, and rewrites `source.json` with the new commit.
Pin a specific ref with `HYPERUI_REF=<sha-or-tag>`.
