#!/usr/bin/env bash
set -euo pipefail

root=${SHARED_PAGE_ROOT:-$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)}
version_file="$root/scripts/shared-page.version"
source_dirs=(js css images fonts)
source_files=(manifest.json)
usage() {
  echo "usage: shared-page.sh sync <tag> | check" >&2
  exit 2
}

[[ $# -ge 1 ]] || usage
command=$1
case "$command" in
  sync)
    [[ $# -eq 2 ]] || usage
    tag=$2
    [[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag: $tag" >&2; exit 1; }
    ;;
  check)
    [[ $# -eq 1 ]] || usage
    ;;
  *) usage ;;
esac

temp=$(mktemp -d)
cleanup() { rm -rf "$temp"; }
trap cleanup EXIT

if [[ -n ${SHARED_PAGE_SOURCE:-} ]]; then
  source_root=$SHARED_PAGE_SOURCE
else
  if [[ $command == sync ]]; then
    source_tag=$tag
  else
    [[ -f $version_file ]] || { echo "missing $version_file" >&2; exit 1; }
    IFS= read -r source_tag < "$version_file" || true
    [[ $source_tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag in $version_file" >&2; exit 1; }
  fi
  archive="$temp/source.tar.gz"
  curl -fsSL --retry 5 --retry-all-errors --max-time 60 "https://github.com/yuta-yoshinaga/reversigo/archive/refs/tags/$source_tag.tar.gz" -o "$archive"
  mkdir "$temp/archive"
  tar -xzf "$archive" -C "$temp/archive"
  source_root=$(find "$temp/archive" -mindepth 1 -maxdepth 1 -type d -print -quit)
fi

for entry in "$source_root"/public/.[!.]* "$source_root"/public/..?* "$source_root"/public/*; do
  [[ -e $entry || -L $entry ]] || continue
  name=${entry##*/}
  if [[ $name != index.html && ! " ${source_dirs[*]} " =~ " $name " && ! " ${source_files[*]} " =~ " $name " ]]; then
    echo "unknown entry in source public/: $name" >&2
    exit 1
  fi
done
for name in "${source_dirs[@]}"; do
  [[ -d "$source_root/public/$name" ]] || { echo "missing source public/$name" >&2; exit 1; }
done
[[ -f "$source_root/public/index.html" ]] || { echo "missing source public/index.html" >&2; exit 1; }
for name in "${source_files[@]}"; do
  entry="$source_root/public/$name"
  if [[ -e $entry || -L $entry ]]; then
    [[ -f $entry && ! -L $entry ]] || { echo "source public/$name is not a regular file" >&2; exit 1; }
  fi
done

python3 -I - "$source_root/public/index.html" "$temp/index.html" <<'PY'
import pathlib
import sys

source = pathlib.Path(sys.argv[1]).read_bytes()
replacements = [
    (b"        Reversi.start('#reversi');", b"        Reversi.start('#reversi', { storage: 'nodejs', features: ['GameResult'] });"),
    (b'    <script src="./js/func.js"></script>', b'    <script src="./js/func.js"></script>\n    <script src="./check-setting.js"></script>'),
    (b'    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">', b'    <meta property="og:image" content="https://reversinodejs.onrender.com/images/preview.png">'),
]
lines = source.splitlines(keepends=True)
counts = [sum(line.removesuffix(b"\n").removesuffix(b"\r") == old for line in lines) for old, _ in replacements]
if any(count != 1 for count in counts):
    raise SystemExit(f"expected exactly one index.html line for each replacement, found {counts}")
for old, new in replacements:
    for i, line in enumerate(lines):
        ending = b"\r\n" if line.endswith(b"\r\n") else b"\n" if line.endswith(b"\n") else b""
        if line.removesuffix(b"\n").removesuffix(b"\r") == old:
            lines[i] = (new.replace(b"\n", ending) if ending else new) + ending
            break
pathlib.Path(sys.argv[2]).write_bytes(b"".join(lines))
PY

if [[ $command == sync ]]; then
  for name in "${source_files[@]}"; do
    entry="$root/public/$name"
    if [[ -e $entry || -L $entry ]]; then
      [[ -f $entry && ! -L $entry ]] || { echo "public/$name is not a regular file" >&2; exit 1; }
    fi
  done
  stage="$temp/public"
  mkdir "$stage"
  for name in "${source_dirs[@]}"; do cp -a "$source_root/public/$name" "$stage/$name"; done
  cp "$temp/index.html" "$stage/index.html"
  for name in "${source_files[@]}"; do
    if [[ -f "$source_root/public/$name" ]]; then cp "$source_root/public/$name" "$stage/$name"; fi
  done
  for name in "${source_dirs[@]}"; do
    rm -rf "$root/public/$name"
    cp -a "$stage/$name" "$root/public/$name"
  done
  cp "$stage/index.html" "$root/public/index.html"
  for name in "${source_files[@]}"; do
    rm -f "$root/public/$name"
    if [[ -f "$stage/$name" ]]; then cp "$stage/$name" "$root/public/$name"; fi
  done
  printf '%s\n' "$tag" > "$version_file"
  exit 0
fi

[[ -f $version_file ]] || { echo "missing $version_file" >&2; exit 1; }
IFS= read -r tag < "$version_file" || true
[[ $tag =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "invalid tag in $version_file" >&2; exit 1; }
status=0
# Short names keep the report readable.
ln -s "$(cd "$source_root/public" && pwd)" "$temp/expected"
ln -s "$(cd "$root/public" && pwd)" "$temp/actual"
for name in "${source_dirs[@]}"; do
  if ! (cd "$temp" && diff -rq -- "expected/$name" "actual/$name") >&2; then status=1; fi
done
for name in "${source_files[@]}"; do
  expected="$source_root/public/$name"
  actual="$root/public/$name"
  if [[ -e $expected || -L $expected ]]; then
    if [[ -e $actual || -L $actual ]]; then
      if [[ -f $actual && ! -L $actual ]]; then
        if ! cmp -s "$expected" "$actual"; then
          diff -u --label="expected public/$name" --label="actual public/$name" "$expected" "$actual" >&2 || true
          status=1
        fi
      else
        echo "actual public/$name is not a regular file" >&2
        status=1
      fi
    else
      echo "missing actual public/$name" >&2
      status=1
    fi
  elif [[ -e $actual || -L $actual ]]; then
    echo "unexpected actual public/$name" >&2
    status=1
  fi
done
if ! cmp -s "$temp/index.html" "$root/public/index.html"; then
  diff -u --label="expected public/index.html" --label="actual public/index.html" "$temp/index.html" "$root/public/index.html" >&2 || true
  status=1
fi
if [[ $status -eq 0 ]]; then
  echo "public/ matches reversigo $tag"
fi
exit "$status"
