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
repo="$TMP/repo"
mkdir -p "$repo/.claude/skills/land-pr/scripts" "$repo/.claude/skills/mutation-proof/scripts" "$repo/dist" "$repo/test" "$TMP/bin"
git -C "$repo" init -q -b develop
git -C "$repo" config user.name 'Hook Test'
git -C "$repo" config user.email 'hook-test@example.invalid'
printf 'base\n' > "$repo/base.txt"
git -C "$repo" add base.txt
git -C "$repo" commit -qm base
cp "$ROOT/.claude/skills/land-pr/scripts/merge-gate.sh" "$repo/.claude/skills/land-pr/scripts/"
cp "$ROOT/.claude/skills/mutation-proof/scripts/mutate.sh" "$repo/.claude/skills/mutation-proof/scripts/"
chmod +x "$repo/.claude/skills"/*/scripts/*.sh
cat > "$TMP/bin/gh" <<'GH'
#!/usr/bin/env bash
set -euo pipefail
if [[ ${GH_MODE:-} == fail ]]; then exit 7; fi
if [[ ${GH_MODE:-} == flaky ]]; then key="$GH_STATE/$(printf '%s' "$*" | md5sum | cut -c1-32)"; [ -e "$key" ] || { touch "$key"; exit 7; }; fi
if [[ "$1 $2" == 'pr view' ]]; then
  data='{}'; [[ "$*" != *headRefOid* ]] || data="{\"headRefOid\":\"${GH_SHA:-abc123}\"}"
  [[ "$*" != *reviews* ]] || data='{"reviews":[]}'
  [[ "$*" != *comments* ]] || data='{"comments":[]}'
  jq -r "${*: -1}" <<< "$data"
elif [[ "$1 $2" == 'pr checks' ]]; then
  jobs='[{"bucket":"pass","name":"Hook Tests"},{"bucket":"pass","name":"Lint"},{"bucket":"pass","name":"Tests"},{"bucket":"pass","name":"Dist In Sync"},{"bucket":"pass","name":"Shared Page"}]'
  case ${GH_MODE:-green} in
    pending) data=$(jq -c '.[0].bucket="pending"' <<< "$jobs") ;;
    failing) data=$(jq -c '.[0].bucket="fail"' <<< "$jobs") ;;
    cancel) data=$(jq -c '.[0].bucket="cancel"' <<< "$jobs") ;;
    missing) data=$(jq -c '.[1:]' <<< "$jobs") ;;
    no-page) data=$(jq -c '.[0:-1]' <<< "$jobs") ;;
    others) data='[{"bucket":"pass","name":"Other workflow"}]' ;;
    aging) data=$(jq -c '.+[{"bucket":"pending","name":"renovate/stability-days"}]' <<< "$jobs") ;;
    aging-four) data=$(jq -c '.[1:]+[{"bucket":"pending","name":"renovate/stability-days"}]' <<< "$jobs") ;;
    *) data=$jobs ;;
  esac
  printf '%s\n' "$data"
elif [[ "$1" == api ]]; then echo '[]'; fi
GH
chmod +x "$TMP/bin/gh"
export PATH="$TMP/bin:$PATH" GH_STATE="$TMP/gh-state" GATE_RETRY_WAIT=0
mkdir -p "$GH_STATE"
merge="$repo/.claude/skills/land-pr/scripts/merge-gate.sh"
check 'merge gate all pass' 0 env GH_MODE=green GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate missing Shared Page blocks' 1 env GH_MODE=no-page GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate pending blocks' 1 env GH_MODE=pending GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate failing blocks' 1 env GH_MODE=failing GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate cancelled blocks' 1 env GH_MODE=cancel GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate SHA mismatch blocks' 1 env GH_MODE=green GH_SHA=wrong bash "$merge" 12 abc123
check 'merge gate missing required job blocks' 1 env GH_MODE=missing GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate other workflow only blocks' 1 env GH_MODE=others GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate gh failure blocks' 1 env GH_MODE=fail GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate ignores the pending age of an update' 0 env GH_MODE=aging GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate does not count the age of an update' 1 env GH_MODE=aging-four GH_SHA=abc123 bash "$merge" 12 abc123
check 'merge gate transient connection recovers' 0 env GH_MODE=flaky GH_SHA=abc123 bash "$merge" 12 abc123
mutate="$repo/.claude/skills/mutation-proof/scripts/mutate.sh"
printf 'const state = "ORIGINAL"\n' > "$TMP/sample.js"
check 'mutation PROVEN' 0 bash "$mutate" "$TMP/sample.js" ORIGINAL MUTATED -- bash -c 'grep -q MUTATED "$1" && exit 1 || exit 0' _ "$TMP/sample.js"
grep -q ORIGINAL "$TMP/sample.js" && ! grep -q MUTATED "$TMP/sample.js" && { echo 'ok - PROVEN restores file'; PASS=$((PASS+1)); } || { echo 'FAIL - PROVEN restore'; FAIL=$((FAIL+1)); }
check 'mutation NOT PROVEN' 1 bash "$mutate" "$TMP/sample.js" ORIGINAL MUTATED -- true
grep -q ORIGINAL "$TMP/sample.js" && ! grep -q MUTATED "$TMP/sample.js" && { echo 'ok - NOT PROVEN restores file'; PASS=$((PASS+1)); } || { echo 'FAIL - NOT PROVEN restore'; FAIL=$((FAIL+1)); }
printf 'ORIGINAL ORIGINAL\n' > "$TMP/twice.js"
check 'mutation duplicate literal aborts' 3 bash "$mutate" "$TMP/twice.js" ORIGINAL MUTATED -- true
[ "$(cat "$TMP/twice.js")" = 'ORIGINAL ORIGINAL' ] && { echo 'ok - duplicate leaves file unchanged'; PASS=$((PASS+1)); } || { echo 'FAIL - duplicate changed file'; FAIL=$((FAIL+1)); }
printf 'const x = 1\n' > "$TMP/failures.js"
check 'four failures warns above limit' 0 bash "$mutate" "$TMP/failures.js" 'const x = 1' 'const x = 2' -- bash -c 'if grep -q "const x = 2" "$1"; then printf "ℹ fail 4\\n"; exit 1; else printf "ℹ fail 0\\n"; exit 0; fi' _ "$TMP/failures.js"
grep -Fq 'WARNING: mutation caused 4 failing tests' "$TMP/case.out" && { echo 'ok - four failures warning'; PASS=$((PASS+1)); } || { echo 'FAIL - four failures warning missing'; FAIL=$((FAIL+1)); }
check 'three failures does not warn' 0 bash "$mutate" "$TMP/failures.js" 'const x = 1' 'const x = 2' -- bash -c 'if grep -q "const x = 2" "$1"; then printf "# fail 3\\n"; exit 1; else printf "# fail 0\\n"; exit 0; fi' _ "$TMP/failures.js"
! grep -Fq 'WARNING:' "$TMP/case.out" && { echo 'ok - three failures no warning'; PASS=$((PASS+1)); } || { echo 'FAIL - three failures warned'; FAIL=$((FAIL+1)); }
echo "$PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
