#!/usr/bin/env bash
set -euo pipefail

echo "=== bytecrushed studios V2.0 — Ubuntu Setup ==="

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Error: apt-get not found. This script is intended for Ubuntu/Debian."
  exit 1
fi

echo "[1/5] Installing system dependencies (curl, git, build-essential)..."
sudo apt-get update -y
sudo apt-get install -y curl ca-certificates gnupg git build-essential

NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR=$(node -v | sed 's/^v//' | cut -d. -f1)
  if [ "$NODE_MAJOR" -lt 22 ]; then
    NEED_NODE=1
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  echo "Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
fi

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
echo "1. .env is initialized with BETTER_AUTH_SECRET & PLATFORM_MASTER_KEY (customize optional integrations in .env)"
echo "2. Bootstrap your admin account: ADMIN_EMAIL=you@bytecrushed.com ADMIN_PASSWORD=... npm run db:seed-admin"
echo "3. Start platform: npm start (http://localhost:3000)"
