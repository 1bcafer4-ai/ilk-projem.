#!/usr/bin/env bash
# CAFER AI OFFICE — güncellemeleri indirir ve uygulamayı yeniden hazırlar (Linux / macOS)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export NEXT_TELEMETRY_DISABLED=1
if curl -sf -o /dev/null --max-time 2 http://127.0.0.1:3000; then
  echo "CAFER AI OFFICE şu an açık. Önce kapatın."; exit 1
fi
cd "$ROOT" && git pull
"$ROOT/backend/.venv/bin/pip" install -q -r "$ROOT/backend/requirements.txt"
cd "$ROOT/frontend" && npm install --no-fund --no-audit && npm run build
echo "Güncelleme tamam."
