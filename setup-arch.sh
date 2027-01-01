#!/usr/bin/env bash
set -euo pipefail

echo "=== bytecrushed studios V2.0 — Arch Linux Setup ==="

if ! command -v pacman >/dev/null 2>&1; then
  echo "Error: pacman not found. This script is intended for Arch Linux."
  exit 1
fi

echo "[1/5] Installing Node.js 22+, npm, git, and base-devel..."
sudo pacman -Sy --needed --noconfirm nodejs npm git base-devel

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "[2/5] Installing V2 workspace dependencies..."
npm install

echo "[3/5] Initializing .env with BETTER_AUTH_SECRET & PLATFORM_MASTER_KEY..."
npm run env:init

echo "[4/5] Building bytecrushed V2 platform..."
npm run build

echo "[5/5] Running verification tests..."
npm test

echo ""
echo "=== Setup complete! ==="
echo "1. .env is initialized with generated secrets (review/customize optional integrations in .env)"
echo "2. Bootstrap your admin account: ADMIN_EMAIL=you@bytecrushed.com ADMIN_PASSWORD=... npm run db:seed-admin"
echo "3. Start bytecrushed studios V2 with: npm start (http://localhost:3000)"
