#!/usr/bin/env bash
# Run reversigo's live browser test against the locally started server.
set -euo pipefail
port=${1:-18080}
pid=''
cleanup() {
  local rc=$?
  if [[ $rc -ne 0 && -n $pid ]]; then cat "$log" >&2 || true; fi
  if [[ -n $pid ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  rm -f "$log"
  exit "$rc"
}
log=$(mktemp)
trap cleanup EXIT
(cd reversigo/e2e && npm ci && npx playwright install --with-deps --only-shell chromium)
PORT="$port" node dist/index.js >"$log" 2>&1 &
pid=$!
for _ in {1..60}; do
  if curl -fsS --max-time 2 "http://127.0.0.1:$port/" >/dev/null; then break; fi
  sleep 1
done
curl -fsS --max-time 2 "http://127.0.0.1:$port/" >/dev/null
(cd reversigo/e2e && node live.js "http://127.0.0.1:$port/")
echo "server passed the browser test"
