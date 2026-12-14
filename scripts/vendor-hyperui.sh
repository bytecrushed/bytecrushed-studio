#!/usr/bin/env bash
# Vendor the HyperUI component corpus into blocks/vendor/hyperui.
# Usage: ./scripts/vendor-hyperui.sh
#        HYPERUI_REF=<sha|tag> ./scripts/vendor-hyperui.sh
set -euo pipefail

REPO="${HYPERUI_REPO:-https://github.com/markmead/hyperui.git}"
REF="${HYPERUI_REF:-main}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEST="$ROOT/blocks/vendor/hyperui"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "Cloning $REPO @ $REF ..."
git clone --depth 1 --sparse --branch "$REF" "$REPO" "$TMP/repo" >/dev/null 2>&1
cd "$TMP/repo"
git sparse-checkout init --cone
git sparse-checkout set public/examples

SHA="$(git rev-parse HEAD)"
mkdir -p "$DEST"
rm -rf "$DEST/examples"
cp -R public/examples "$DEST/examples"
cp LICENSE "$DEST/LICENSE"

FILES="$(find "$DEST/examples" -name '*.html' | wc -l | tr -d ' ')"
BYTES="$(find "$DEST/examples" -name '*.html' -printf '%s\n' | awk '{s+=$1} END {print s+0}')"
NOW="$(date -u +%Y-%m-%d)"

cat > "$DEST/source.json" <<JSON
{
  "library": "hyperui",
  "repo": "$REPO",
  "commit": "$SHA",
  "ref": "$REF",
  "vendoredAt": "$NOW",
  "license": "MIT",
  "copyright": "Copyright (c) Mark Mead",
  "fileCount": $FILES,
  "bytes": $BYTES,
  "paths": {
    "marketing": "examples/marketing",
    "application": "examples/application",
    "templates": "examples/templates",
    "neobrutalism": "examples/neobrutalism"
  },
  "notes": "Raw Tailwind v4 HTML examples. Each variant has a light file and often a -dark.html twin. Vendored pristine; ByteCrushed transforms live in blocks/catalog and blocks/custom."
}
JSON

echo "Vendored HyperUI $SHA ($FILES files, $BYTES bytes) into $DEST"
