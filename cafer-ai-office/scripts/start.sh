#!/usr/bin/env bash
# CAFER AI OFFICE — başlatır. Kullanım modu: ./scripts/start.sh   Geliştirme modu: ./scripts/start.sh dev
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MODE="${1:-prod}"
export NEXT_TELEMETRY_DISABLED=1

cd "$ROOT/frontend"
if [ "$MODE" = "prod" ] && { [ ! -f .next/BUILD_ID ] || [ ! -f .next/required-server-files.json ]; }; then
  echo "İlk çalıştırma: uygulama hazırlanıyor..."
  npm run build
fi

cd "$ROOT/backend"
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACK=$!
trap 'kill $BACK 2>/dev/null || true' EXIT

cd "$ROOT/frontend"
echo "CAFER AI OFFICE → http://127.0.0.1:3000"
if [ "$MODE" = "prod" ]; then npm run start; else npm run dev; fi
