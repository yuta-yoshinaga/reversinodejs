#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
PASS=0
FAIL=0
check() {
  local name=$1 expected=$2; shift 2
  local rc=0
  "$@" >"$TMP/case.out" 2>&1 || rc=$?
  if [ "$rc" -eq "$expected" ]; then echo "ok - $name"; PASS=$((PASS+1)); else echo "FAIL - $name (expected $expected, got $rc)"; cat "$TMP/case.out"; FAIL=$((FAIL+1)); fi
}
repo="$TMP/repo"; source="$TMP/source"
mkdir -p "$repo/scripts" "$repo/public" "$source/public"
for name in js css images fonts; do mkdir -p "$source/public/$name"; printf 'source\n' > "$source/public/$name/file name.txt"; done
write_index() {
  cat > "$source/public/index.html" <<'HTML'
<html>
    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">
    <script src="./js/func.js"></script>
        Reversi.start('#reversi');
</html>
HTML
}
write_index
export SHARED_PAGE_ROOT="$repo" SHARED_PAGE_SOURCE="$source"
script="$ROOT/scripts/shared-page.sh"
invoke() { bash "$script" "$@"; }
snapshot() { (cd "$repo/public" && find . -type f -print0 | sort -z | xargs -0 -r sha256sum); }
check 'invalid tag fails' 1 invoke sync v1.2
check 'sync succeeds' 0 invoke sync v1.2.3
check 'check succeeds after sync' 0 invoke check
grep -q "Reversi.start('#reversi', { storage: 'nodejs', features: \['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3'\] });" "$repo/public/index.html" && { echo 'ok - startup transformed'; PASS=$((PASS+1)); } || { echo 'FAIL - startup transform missing'; FAIL=$((FAIL+1)); }
if grep -q 'check-setting' "$repo/public/index.html"; then echo 'FAIL - removed script is still inserted'; FAIL=$((FAIL+1)); else echo 'ok - no local script inserted'; PASS=$((PASS+1)); fi
grep -Fq 'https://reversinodejs.onrender.com/images/preview.png' "$repo/public/index.html" && { echo 'ok - image host transformed'; PASS=$((PASS+1)); } || { echo 'FAIL - image host missing'; FAIL=$((FAIL+1)); }
printf 'local file\n' > "$repo/public/local.js"
check 'sync preserves a local file' 0 invoke sync v1.2.4
grep -q 'local file' "$repo/public/local.js" && { echo 'ok - a local file preserved'; PASS=$((PASS+1)); } || { echo 'FAIL - a local file lost'; FAIL=$((FAIL+1)); }
check 'check ignores a local file' 0 invoke check

for line in startup image; do
  for count in 0 2; do
    python3 - "$source/public/index.html" "$line" "$count" <<'PY'
import pathlib
import sys
path = pathlib.Path(sys.argv[1])
kind, count = sys.argv[2], int(sys.argv[3])
lines = [
    b"<html>\n",
    b'    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">\n',
    b'    <script src="./js/func.js"></script>\n',
    b"        Reversi.start('#reversi');\n",
    b"</html>\n",
]
targets = {
    "image": b'    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">\n',
    "startup": b"        Reversi.start('#reversi');\n",
}
target = targets[kind]
if count == 0:
    lines.remove(target)
else:
    lines.append(target)
path.write_bytes(b"".join(lines))
PY
    before=$(snapshot)
    check "$line required line count $count rejected" 1 invoke sync v9.9.9
    after=$(snapshot)
    if [ "$before" = "$after" ]; then echo "ok - $line count $count leaves public unchanged"; PASS=$((PASS+1)); else echo "FAIL - $line count $count changed public"; FAIL=$((FAIL+1)); fi
    write_index
  done
done

reset_source() {
  local name
  rm -rf "$source/public"; mkdir -p "$source/public"
  for name in js css images fonts; do mkdir -p "$source/public/$name"; printf 'source\n' > "$source/public/$name/file name.txt"; done
  write_index
}
assert_text() {
  local name=$1 expected=$2 file=$3
  # Newer diff versions put quotes around names that contain spaces.
  if grep -Fq -- "${expected//\'/}" <(tr -d "'" < "$file"); then echo "ok - $name"; PASS=$((PASS+1)); else echo "FAIL - $name"; FAIL=$((FAIL+1)); fi
}
reset_source
printf '<html>\n    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">\n    <script src="./js/func.js"></script>\n        Reversi.start(\x27#reversi\x27);' > "$source/public/index.html"
check 'sync works without a final newline' 0 invoke sync v1.2.3
check 'no-final-newline page checks' 0 invoke check

reset_source
printf '{"name":"source"}\n' > "$source/public/manifest.json"
check 'manifest is copied when present' 0 invoke sync v1.2.3
assert_text 'manifest content copied' '{"name":"source"}' "$repo/public/manifest.json"
check 'manifest checks when present' 0 invoke check
printf '{"name":"changed"}\n' > "$repo/public/manifest.json"
check 'changed manifest is detected' 1 invoke check
rm "$repo/public/manifest.json"
check 'missing manifest is detected' 1 invoke check
printf 'extra\n' > "$repo/public/manifest.json"
rm "$source/public/manifest.json"
check 'unexpected manifest is detected' 1 invoke check
check 'sync removes stale manifest' 0 invoke sync v1.2.3
[ ! -e "$repo/public/manifest.json" ] && { echo 'ok - stale manifest removed'; PASS=$((PASS+1)); } || { echo 'FAIL - stale manifest remains'; FAIL=$((FAIL+1)); }

reset_source
check 'baseline restored for source validation' 0 invoke sync v1.2.3
before=$(snapshot); version_before=$(cat "$repo/scripts/shared-page.version")
mkdir "$source/public/manifest.json"
check 'source manifest directory is rejected' 1 invoke sync v2.0.0
[ "$(snapshot)" = "$before" ] && { echo 'ok - source manifest rejection preserves public'; PASS=$((PASS+1)); } || { echo 'FAIL - source manifest rejection changed public'; FAIL=$((FAIL+1)); }
rmdir "$source/public/manifest.json"
mkdir "$repo/public/manifest.json"
before=$(snapshot); version_before=$(cat "$repo/scripts/shared-page.version")
check 'local manifest directory is rejected' 1 invoke sync v2.0.0
[ "$(snapshot)" = "$before" ] && [ "$(cat "$repo/scripts/shared-page.version")" = "$version_before" ] && { echo 'ok - local manifest rejection preserves public and version'; PASS=$((PASS+1)); } || { echo 'FAIL - local manifest rejection changed state'; FAIL=$((FAIL+1)); }
rmdir "$repo/public/manifest.json"

reset_source
check 'source restored for changed file' 0 invoke sync v1.2.3
printf 'changed\n' > "$repo/public/js/file name.txt"
check 'changed shared file is detected' 1 invoke check
assert_text 'changed file is named' 'actual/js/file name.txt differ' "$TMP/case.out"

reset_source
check 'source restored for extra file' 0 invoke sync v1.2.3
: > "$repo/public/css/extra name.txt"
check 'extra empty file is detected' 1 invoke check
assert_text 'extra file is named' 'Only in actual/css: extra name.txt' "$TMP/case.out"

reset_source
check 'source restored for missing file' 0 invoke sync v1.2.3
rm "$source/public/images/file name.txt"
check 'missing shared file is detected' 1 invoke check
assert_text 'missing file is named' 'Only in actual/images: file name.txt' "$TMP/case.out"

reset_source
check 'source restored for missing directory' 0 invoke sync v1.2.3
rm -rf "$repo/public/fonts"
check 'missing shared directory is detected' 1 invoke check
assert_text 'missing directory is named' 'actual/fonts' "$TMP/case.out"

index_drift() {
  local name=$1 edit=$2 expected=$3
  reset_source
  check "source restored for $name" 0 invoke sync v1.2.3
  python3 - "$repo/public/index.html" "$edit" <<'PYEDIT'
import pathlib
import sys
path = pathlib.Path(sys.argv[1])
text = path.read_text()
edit = sys.argv[2]
if edit == 'html':
    text = text.replace('<html>', '<body>', 1)
elif edit == 'features':
    text = text.replace(", features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3']", '', 1)
elif edit == 'newline':
    text += '\n'
elif edit == 'script':
    text = text.replace('    <script src="./js/func.js"></script>\n', '    <script src="./js/func.js"></script>\n    <script src="./check-setting.js"></script>\n', 1)
path.write_text(text)
PYEDIT
  check "$name is detected" 1 invoke check
  assert_text "$name is reported" "$expected" "$TMP/case.out"
}
index_drift 'index opening tag change' html 'actual public/index.html'
index_drift 'index features removal' features 'actual public/index.html'
index_drift 'index trailing newline' newline 'actual public/index.html'
index_drift 'index extra script' script 'actual public/index.html'

reset_source
check 'source restored for unknown entries' 0 invoke sync v1.2.3
printf 'keep\n' > "$repo/public/kept.txt"
before=$(snapshot); version_before=$(cat "$repo/scripts/shared-page.version")
for entry in 'unknown file.txt' '.unknown-dir'; do
  if [[ $entry == .* ]]; then mkdir "$source/public/$entry"; else printf 'unknown\n' > "$source/public/$entry"; fi
  check "unknown source entry $entry fails sync" 1 invoke sync v2.0.0
  assert_text "unknown source entry $entry is named" "unknown entry in source public/: $entry" "$TMP/case.out"
  check "unknown source entry $entry fails check" 1 invoke check
  assert_text "unknown source entry $entry is named on check" "unknown entry in source public/: $entry" "$TMP/case.out"
  [ "$(snapshot)" = "$before" ] && [ "$(cat "$repo/scripts/shared-page.version")" = "$version_before" ] && { echo "ok - unknown $entry preserves state"; PASS=$((PASS+1)); } || { echo "FAIL - unknown $entry changed state"; FAIL=$((FAIL+1)); }
  if [[ $entry == .* ]]; then rmdir "$source/public/$entry"; else rm "$source/public/$entry"; fi
done

reset_source
mkdir -p "$repo/public/js"; printf 'old\n' > "$repo/public/js/old.txt"; printf 'keep\n' > "$repo/public/404.html"
check 'sync removes stale shared files' 0 invoke sync v1.2.3
[ ! -e "$repo/public/js/old.txt" ] && [ "$(cat "$repo/public/404.html")" = keep ] && [ "$(cat "$repo/scripts/shared-page.version")" = v1.2.3 ] && { echo 'ok - sync cleans shared files, keeps 404, and writes version'; PASS=$((PASS+1)); } || { echo 'FAIL - sync cleanup or version'; FAIL=$((FAIL+1)); }

echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
