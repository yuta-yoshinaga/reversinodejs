#!/usr/bin/env bash
set -euo pipefail
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
PASS=0; FAIL=0
check() {
  local label=$1 expected=$2; shift 2
  local rc=0
  "$@" >"$TMP/out" 2>&1 || rc=$?
  if [[ $rc == "$expected" ]]; then echo "ok - $label"; PASS=$((PASS + 1)); else echo "FAIL - $label expected $expected got $rc"; cat "$TMP/out"; FAIL=$((FAIL + 1)); fi
}
mkdir "$TMP/bin"
cat > "$TMP/bin/curl" <<'CURL'
#!/usr/bin/env bash
printf '%s\n' "$RUNS"
CURL
cat > "$TMP/bin/git" <<'GIT'
#!/usr/bin/env bash
if [[ $1 == cat-file ]]; then exit 0; fi
if [[ $1 == diff ]]; then [[ ${DIFF_SAME:-0} == 1 ]]; exit; fi
exit 1
GIT
chmod +x "$TMP/bin/curl" "$TMP/bin/git"
want=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
old=bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
run_verify() {
  env PATH="$TMP/bin:$PATH" RUNS="$1" DIFF_SAME="${3:-0}" bash "$ROOT/scripts/verify-deploy.sh" https://site.invalid "$2" 0
}
check 'accepts the exact deployed commit' 0 run_verify "$want" "$want"
check 'accepts older commit with the same site files' 0 run_verify "$old" "$want" 1
check 'rejects different deployed site files' 1 run_verify "$old" "$want" 0
[[ $FAIL == 0 ]]
echo "$PASS passed, $FAIL failed"
