#!/usr/bin/env bash
set -euo pipefail

echo "=== bytecrushed studios V2.0 — Arch Linux Setup ==="

if ! command -v pacman >/dev/null 2>&1; then
  echo "Error: pacman not found. This script is intended for Arch Linux."
  exit 1
fi

echo "[1/4] Installing Node.js 22+, npm, git, and base-devel..."
sudo pacman -Sy --needed --noconfirm nodejs npm git base-devel

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "[2/4] Installing V2 workspace dependencies..."
npm install

echo "[3/4] Building bytecrushed V2 platform..."
npm run build

echo "[4/4] Running verification tests..."
npm test

echo ""
echo "=== Setup complete! ==="
echo "Start bytecrushed studios V2 with: npm start"
