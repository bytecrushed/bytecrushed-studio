#!/usr/bin/env bash
set -euo pipefail

echo "=== bytecrushed studios V2.0 — Ubuntu Setup ==="

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Error: apt-get not found. This script is intended for Ubuntu/Debian."
  exit 1
fi

echo "[1/4] Installing system dependencies (curl, git, build-essential)..."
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

echo "[2/4] Installing V2 workspace dependencies..."
npm install

echo "[3/4] Building bytecrushed V2 platform..."
npm run build

echo "[4/4] Running verification tests..."
npm test

echo ""
echo "=== Setup complete! ==="
echo "1. Copy .env.example to .env and configure BETTER_AUTH_SECRET & PLATFORM_MASTER_KEY"
echo "2. Bootstrap your admin account: ADMIN_EMAIL=you@bytecrushed.com ADMIN_PASSWORD=... npm run db:seed-admin"
echo "3. Start platform: npm start (http://localhost:3000)"
