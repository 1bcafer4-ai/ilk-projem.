#!/usr/bin/env bash
# CAFER AI OFFICE — backend (8000) ve frontend (3000) birlikte başlatır. Durdurmak için Ctrl+C.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$ROOT/backend"
.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 &
BACK=$!
trap 'kill $BACK 2>/dev/null || true' EXIT

cd "$ROOT/frontend"
echo "CAFER AI OFFICE → http://localhost:3000"
npm run dev
