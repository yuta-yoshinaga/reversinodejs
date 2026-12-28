#!/usr/bin/env bash
# Fail when dist/ is not what src/ compiles to. Render runs the committed dist/
# and never compiles, so a stale file there is what production serves.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[ -x node_modules/.bin/tsc ] || { echo 'dist:check: run npm ci first' >&2; exit 2; }
# The source maps hold paths relative to the output directory, so it must be a sibling of dist/.
out=$(mktemp -d ./.dist-check.XXXXXX)
trap 'rm -rf "$out"' EXIT
node_modules/.bin/tsc --outDir "$out"
if ! diff -rq dist "$out"; then
  echo 'dist:check: dist/ does not match src/. Run npm run build and commit dist/.' >&2
  exit 1
fi
echo 'dist:check: dist/ matches src/'
