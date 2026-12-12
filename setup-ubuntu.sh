#!/usr/bin/env bash
set -euo pipefail

echo "=== ByteCrushed Studio — Ubuntu Setup ==="

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Error: apt-get not found. This script is intended for Ubuntu/Debian."
  exit 1
fi

echo "[1/5] Installing system dependencies (curl, git, build-essential)..."
sudo apt-get update -y
sudo apt-get install -y curl ca-certificates gnupg git

NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR=$(node -v | sed 's/^v//' | cut -d. -f1)
  if [ "$NODE_MAJOR" -lt 20 ]; then
    NEED_NODE=1
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  echo "Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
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
