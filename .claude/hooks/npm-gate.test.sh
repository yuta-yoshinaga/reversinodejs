#!/usr/bin/env bash
set -uo pipefail

HOOK="$(cd "$(dirname "$0")" && pwd)/npm-gate.sh"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
PROJECT="$T/project"
OTHER="$T/other"
git init -q "$PROJECT"
git init -q "$OTHER"
for repo in "$PROJECT" "$OTHER"; do
  git -C "$repo" config user.email t@e
  git -C "$repo" config user.name test
done
mkdir -p "$PROJECT/node_modules" "$OTHER/node_modules" "$T/bin"
cat > "$T/bin/npm" <<'NPM'
#!/usr/bin/env bash
printf '%s %s\n' "$PWD" "$2" >> "$CALL_LOG"
if [ "${FAIL_NPM:-}" = "$2" ]; then
  echo "failure-$2"
  exit 7
fi
echo "ok-$2"
NPM
chmod +x "$T/bin/npm"
export CALL_LOG="$T/log"
PATH="$T/bin:$PATH"
export PATH
cd "$PROJECT" || exit 1
fail=0
n=0
run() {
  local want=$1 name=$2 command=$3 start=${4:-$PROJECT} out got=pass
  out=$(cd "$start" && printf '{"tool_input":{"command":%s}}' "$(printf '%s' "$command" | jq -Rs .)" | CLAUDE_PROJECT_DIR="$PROJECT" bash "$HOOK")
  LAST_OUT=$out
  [[ "$out" == *'"permissionDecision":"deny"'* ]] && got=block
  n=$((n + 1))
  if [ "$want" = "$got" ]; then
    echo "  ok $name ($got)"
  else
    echo "  FAIL $name expected=$want got=$got :: $out"
    fail=1
  fi
}

echo npm-gate
run pass irrelevant 'git status'
printf 'notes\n' > notes.md
git add notes.md
run pass non_code 'git commit -m x'
git read-tree --empty
printf 'tracked baseline\n' > tracked.md
git add tracked.md
git -c core.hooksPath=/dev/null commit -qm baseline
printf '<<<<<<< HEAD\n' > conflict.md
: > "$CALL_LOG"
run block untracked_conflict_add_commit 'git add conflict.md && git commit -m x'
[[ "$LAST_OUT" == *'conflict.md'* ]] || { echo 'FAIL untracked conflict reason omitted filename'; fail=1; }
git read-tree HEAD
printf 'tracked baseline\n<<<<<<< branch\n' > tracked.md
run block tracked_conflict 'git add tracked.md && git commit -m x'
[[ "$LAST_OUT" == *'tracked.md'* ]] || { echo 'FAIL tracked conflict reason omitted filename'; fail=1; }
git read-tree HEAD
printf 'tracked baseline\n' > tracked.md
rm -f conflict.md
printf 'tracked baseline\n' > clean.md
run pass clean_add_commit 'git add clean.md && git commit -m x'
git read-tree HEAD
printf 'prefix <<< in prose\n=======\n' > prose.md
run pass markdown_nonmarkers 'git add prose.md && git commit -m x'
git read-tree HEAD
printf 'tracked baseline\n' > tracked.md
printf '<<<<<<< foreign\n' > "$OTHER/conflict.md"
git -C "$OTHER" add conflict.md
: > "$CALL_LOG"
run pass foreign_conflict 'cd "$OTHER" && git add conflict.md && git commit -m x'
[ ! -s "$CALL_LOG" ] || { echo 'FAIL npm ran for foreign conflict'; fail=1; }
git read-tree --empty
printf 'const x = 1\n' > x.ts
git add x.ts
run pass npm_success 'git commit -m x'
[ "$(wc -l < "$CALL_LOG")" -eq 3 ] || { echo 'FAIL not exactly three scripts ran'; fail=1; }
for script in lint typecheck test; do grep -Fq "$PROJECT $script" "$CALL_LOG" || { echo "FAIL missing $script"; fail=1; }; done
run pass dynamic_cd_success 'cd "$PWD" && git commit -am x'
FAIL_NPM=lint
export FAIL_NPM
run block npm_failure 'git commit -m x'
run block dynamic_cd_failure 'cd "$PWD" && git commit -am x'
unset FAIL_NPM
# Every requested path category independently triggers the gate.
for path in biome.json tsconfig.json; do
  git read-tree --empty
  mkdir -p "$(dirname "$path")"
  printf '{}\n' > "$PROJECT/$path"
  git -C "$PROJECT" add "$path"
  : > "$CALL_LOG"
  run pass "trigger_$path" 'git commit -m x'
  [ "$(wc -l < "$CALL_LOG")" -eq 3 ] || { echo "FAIL not exactly three scripts ran for $path"; fail=1; }
done
for path in README.md page.vue dist/x.js.map; do
  git read-tree --empty
  mkdir -p "$(dirname "$path")"
  printf 'unchanged\n' > "$PROJECT/$path"
  git -C "$PROJECT" add "$path"
  : > "$CALL_LOG"
  run pass "skip_$path" 'git commit -m x'
  [ ! -s "$CALL_LOG" ] || { echo "FAIL npm ran for $path"; fail=1; }
done

# Same repository through cd and git -C must run npm at the resolved root.
git read-tree --empty
printf 'const y = 2\n' > "$PROJECT/cd.ts"
git -C "$PROJECT" add cd.ts
run pass cd_target "cd '$PROJECT' && git commit -m x" "$T"
grep -q "^$PROJECT lint$" "$CALL_LOG" || { echo 'FAIL npm did not run at resolved project root'; fail=1; }
git read-tree --empty
printf 'const z = 3\n' > "$PROJECT/c-option.ts"
git -C "$PROJECT" add c-option.ts
run pass git_c_target "git -C '$PROJECT' commit -m x" "$T"

# A second disposable repository is outside this project's common Git dir.
printf 'const outside = 1\n' > "$OTHER/outside.ts"
git -C "$OTHER" add outside.ts
: > "$CALL_LOG"
run pass foreign_cd "cd '$OTHER' && git commit -m x"
run pass foreign_git_c "git -C '$OTHER' commit -m x"
[ ! -s "$CALL_LOG" ] || { echo 'FAIL npm ran for a different repository'; fail=1; }

git read-tree --empty
printf 'const missing = 1\n' > "$PROJECT/missing.ts"
git -C "$PROJECT" add missing.ts
rm -rf "$PROJECT/node_modules"
run block missing_modules 'git commit -am x'
[ "$fail" -eq 0 ] || exit 1
echo "npm-gate: $n cases"
