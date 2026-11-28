#!/usr/bin/env bash
# 로컬 개발 서버 실행: backend(FastAPI :8010) + frontend(Next.js :3001)
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

if [ ! -d "$ROOT/backend/.venv" ]; then
  python3 -m venv "$ROOT/backend/.venv"
  "$ROOT/backend/.venv/bin/pip" install -q -r "$ROOT/backend/requirements.txt" uvicorn
fi
[ -d "$ROOT/frontend/node_modules" ] || (cd "$ROOT/frontend" && npm install)
[ -f "$ROOT/frontend/.env.local" ] || echo "BACKEND_URL=http://127.0.0.1:8010" > "$ROOT/frontend/.env.local"

(cd "$ROOT/backend" && .venv/bin/uvicorn main:app --reload --port 8010) &
BACK=$!
trap 'kill $BACK 2>/dev/null' EXIT
cd "$ROOT/frontend" && npm run dev -- -p 3001
