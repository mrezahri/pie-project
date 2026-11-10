#!/usr/bin/env bash
# BreakBite — double-click launcher.
# Starts the site on this PC, opens the browser, done.
# Stop the site: press Ctrl+C in the window (or just close the window).

set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

PORT=8080
URL="http://localhost:$PORT"

say() { printf '\033[1;36m  %s\033[0m\n' "$*"; }

# --- One-time setup (only on a fresh clone / new PC) ------------------------
if [ ! -d node_modules ] || [ ! -f .output/server/index.mjs ]; then
  command -v pnpm >/dev/null 2>&1 || {
    echo "Node.js and pnpm are required but not found."
    echo "Install them from https://nodejs.org and:  npm i -g pnpm"
    read -rp "Press Enter to close..."
    exit 1
  }
  [ -d node_modules ] || { echo "First run: installing dependencies (a few minutes, only once)..."; pnpm install --frozen-lockfile; }
  [ -f .output/server/index.mjs ] || { echo "First run: building the site (a few minutes, only once)..."; pnpm build; }
fi

# --- If BreakBite is already running, restart it (fresh build, fresh code) --
if curl -s -m 2 "$URL/api/public/health" 2>/dev/null | grep -q '"status":"ok"'; then
  say "BreakBite already running — restarting it..."
  pkill -f "node .*\.output/server/index\.mjs" 2>/dev/null || true
  sleep 1
fi

# --- Start the server (the database creates + seeds itself automatically) --
say "Starting BreakBite on port $PORT..."
PORT=$PORT node .output/server/index.mjs > /tmp/breakbite.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null; echo "BreakBite stopped."; exit 0' INT TERM

# --- Wait until it answers --------------------------------------------------
for _ in $(seq 1 30); do
  curl -s -m 2 "$URL/api/public/health" 2>/dev/null | grep -q '"status":"ok"' && break
  sleep 1
done

if ! curl -s -m 2 "$URL/api/public/health" 2>/dev/null | grep -q '"status":"ok"'; then
  echo "Something went wrong. Last lines from the server log:"
  tail -20 /tmp/breakbite.log
  read -rp "Press Enter to close..."
  exit 1
fi

say "BreakBite is running!"
LAN_IP="$(ip -4 addr show 2>/dev/null | grep -oP '(?<=inet\s)(10\.|192\.168\.)[0-9.]+' | head -1 || true)"
echo ""
say "Site (this PC):   $URL"
[ -n "$LAN_IP" ] && say "From WiFi/phones: http://$LAN_IP:$PORT"
say "Stop:             press Ctrl+C here, or close this window"
echo ""
say "Keep this window open while using the site. Server log: /tmp/breakbite.log"

# Open the browser (best effort).
command -v xdg-open >/dev/null 2>&1 && xdg-open "$URL" >/dev/null 2>&1 || true

wait $SERVER_PID
