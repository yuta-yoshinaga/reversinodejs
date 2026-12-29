#!/usr/bin/env bash
# Run the repository's npm checks before commits that include frontend files.
# Resolve the commit's actual repository so hooks work across cd and git -C.
# commit-sanity checks only the index; this gate also catches markers in a one-line add && commit.
set -uo pipefail

SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
payload=$(cat)
cmd=$(printf '%s' "$payload" | jq -r '.tool_input.command // ""')
scope=$(printf '%s' "$cmd" | python3 "$SCRIPT_DIR/lib/commit-scope.py")
if [ "$scope" = none ]; then
  echo '{}'
  exit 0
fi

ROOT=$(printf '%s' "$cmd" | python3 "$SCRIPT_DIR/lib/commit-scope.py" root "$PWD" 2>/dev/null) || ROOT=$PWD
ROOT=$(git -C "$ROOT" rev-parse --show-toplevel 2>/dev/null) || {
  echo '{}'
  exit 0
}
PROJECT=${CLAUDE_PROJECT_DIR:-$PWD}
PROJECT_COMMON=$(git -C "$PROJECT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || {
  echo '{}'
  exit 0
}
TARGET_COMMON=$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || {
  echo '{}'
  exit 0
}
if [ "$TARGET_COMMON" != "$PROJECT_COMMON" ]; then
  echo '{}'
  exit 0
fi

cd "$ROOT" || { echo '{}'; exit 0; }
if [ "$scope" = worktree ]; then
  conflict_file=''
  conflict_file=$(git diff --no-ext-diff --unified=0 HEAD -- 2>/dev/null | awk '
    /^\+\+\+ b\// { file=substr($0, 7); next }
    /^\+/ && ($0 ~ /^\+<<<<<<<[ \t]/ || $0 ~ /^\+>>>>>>>[ \t]/) { print file; exit }
  ')
  if [ -z "$conflict_file" ]; then
    while IFS= read -r file; do
      [ -n "$file" ] || continue
      if LC_ALL=C grep -nE '^(<<<<<<<|>>>>>>>)[[:blank:]]' -- "$file" >/dev/null 2>&1; then
        conflict_file=$file
        break
      fi
    done < <(git ls-files -o --exclude-standard)
  fi
  if [ -n "$conflict_file" ]; then
    jq -nc --arg file "$conflict_file" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Blocked: conflict marker found in " + $file + ". Resolve it before committing.")}}'
    exit 0
  fi
fi
files=$(git diff --cached --name-only)
if [ "$scope" = worktree ]; then
  files+=$'\n'"$(git diff --name-only HEAD 2>/dev/null || true)"$'\n'"$(git ls-files -o --exclude-standard)"
fi
if ! printf '%s\n' "$files" | awk 'NF && ($0 ~ /\.(ts|js|mjs|cjs)$/ || $0 ~ /(^|\/)(package\.json|package-lock\.json|tsconfig\.json|biome\.json)$/) { found=1 } END { exit !found }'; then
  echo '{}'
  exit 0
fi
if [ ! -d node_modules ]; then
  jq -nc '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:"Blocked: node_modules is missing. Run npm ci, then retry the commit."}}'
  exit 0
fi

outs=$(mktemp -d)
pids=()
names=(lint typecheck test)
for name in "${names[@]}"; do
  (npm run "$name" >"$outs/$name" 2>&1; echo $? >"$outs/$name.rc") &
  pids+=("$!")
done
for pid in "${pids[@]}"; do
  wait "$pid" || true
done
failed=''
for name in "${names[@]}"; do
  if [ "$(cat "$outs/$name.rc" 2>/dev/null)" != 0 ]; then
    failed+=$'\n'"$name:"$'\n'"$(tail -n 30 "$outs/$name")"$'\n'
  fi
done
rm -rf "$outs"
if [ -n "$failed" ]; then
  jq -nc --arg why "$failed" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Blocked: npm checks failed:"+$why)}}'
else
  echo '{}'
fi
