#!/usr/bin/env bash
# Build the API documentation of src/ in _site/. Needs `npm ci --prefix typedoc` first.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
[ -x typedoc/node_modules/.bin/typedoc ] || { echo 'docs: run npm ci --prefix typedoc first' >&2; exit 2; }
typedoc/node_modules/.bin/typedoc --options typedoc/typedoc.json
test -s _site/index.html
# TypeDoc copies LICENSE to media/, but does not change a link around a picture, such as the badge.
sed -i 's|href="LICENSE"|href="media/LICENSE"|g' _site/index.html
test -f _site/media/LICENSE
# A class that typedoc/index.ts does not list would be left out without a warning.
for file in src/*.ts; do
  name=$(basename "$file" .ts)
  [ "$name" = index ] && continue
  if ! compgen -G "_site/*/$name.html" >/dev/null; then
    echo "docs: $name has no page. Add it to typedoc/index.ts." >&2
    exit 1
  fi
done
