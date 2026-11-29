#!/usr/bin/env bash
# CAFER AI OFFICE — ilk kurulum (Linux / macOS)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export NEXT_TELEMETRY_DISABLED=1

echo "==> Backend: Python sanal ortamı ve bağımlılıklar"
cd "$ROOT/backend"
python3 -m venv .venv
.venv/bin/pip install --upgrade pip >/dev/null
.venv/bin/pip install -r requirements-dev.txt
[ -f .env ] || cp .env.example .env

echo "==> Frontend: web paketleri"
cd "$ROOT/frontend"
npm install

echo "==> Uygulama hazırlanıyor"
npm run build

echo "Kurulum tamam. Başlatmak için: ./scripts/start.sh"
