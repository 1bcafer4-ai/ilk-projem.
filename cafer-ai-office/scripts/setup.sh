#!/usr/bin/env bash
# CAFER AI OFFICE — ilk kurulum (Linux / macOS)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> Backend: Python sanal ortamı ve bağımlılıklar"
cd "$ROOT/backend"
python3 -m venv .venv
.venv/bin/pip install --upgrade pip >/dev/null
.venv/bin/pip install -r requirements-dev.txt
[ -f .env ] || cp .env.example .env

echo "==> Frontend: npm bağımlılıkları"
cd "$ROOT/frontend"
npm install

echo "Kurulum tamam. Başlatmak için: ./scripts/start.sh"
