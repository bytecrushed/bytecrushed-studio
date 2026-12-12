#!/usr/bin/env bash
set -euo pipefail

echo "=== ByteCrushed Studio — Arch Linux Setup ==="

if ! command -v pacman >/dev/null 2>&1; then
  echo "Error: pacman not found. This script is intended for Arch Linux."
  exit 1
fi

echo "[1/5] Updating system and installing dependencies (nodejs, npm, git, curl)..."
sudo pacman -Syu --needed --noconfirm nodejs npm git curl

NODE_MAJOR=$(node -v | sed 's/^v//' | cut -d. -f1)
if [ "$NODE_MAJOR" -lt 20 ]; then
  echo "Error: Node.js >= 20 is required (found $(node -v)). Please upgrade nodejs."
  exit 1
fi
echo "Using Node.js $(node -v) and npm $(npm -v)"

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "[2/5] Installing root Node.js dependencies..."
npm install

echo "[3/5] Installing Studio frontend dependencies..."
npm --prefix app/frontend install

echo "[4/5] Building Studio frontend..."
npm run build:frontend

echo "[5/5] Running verification tests..."
mkdir -p projects
npm test

echo ""
echo "=== Setup complete! ==="
echo "Start ByteCrushed Studio with:"
echo "  npm start"
echo "Then open http://localhost:4100"
