#!/usr/bin/env bash
set -uo pipefail
pr=${1:?usage: merge-gate.sh <pr-number> [expected-head-sha]}
expected=${2:-$(git rev-parse HEAD 2>/dev/null)}
fail=0
# The connection to GitHub fails now and then, so one failure is no answer.
gh() {
  local out try
  for try in 1 2 3; do
    if out=$(command gh "$@"); then printf '%s\n' "$out"; return 0; fi
    [ "$try" = 3 ] || sleep "${GATE_RETRY_WAIT:-2}"
  done
  return 1
}
say() { printf '  %-6s %s\n' "$1" "$2"; }
echo "merge gate: PR #$pr"
if ! head=$(gh pr view "$pr" --json headRefOid --jq .headRefOid 2>/dev/null); then
  say FAIL 'cannot read PR head (gh command failed)'; exit 1
fi
# A push can return the previous commit's green checks briefly; require the exact head.
if [ -n "$head" ] && [ "$head" = "$expected" ]; then say ok "head matches ($head)"; else say FAIL "PR head '$head' != expected '$expected'"; fail=1; fi
if ! checks=$(gh pr checks "$pr" --json bucket,name 2>/dev/null); then
  say FAIL 'cannot read checks (gh command failed)'; echo 'VERDICT: BLOCKED'; exit 1
fi
# Renovate keeps this mark pending until an update is some days old. It only
# concerns its own merges, and a person who merges earlier has decided that.
if ! parsed=$(printf '%s' "$checks" | python3 -I -c 'import json,sys; c=[x for x in json.load(sys.stdin) if not (x.get("name")=="renovate/stability-days" and x.get("bucket")=="pending")]; print(sum(x.get("bucket")=="pending" for x in c)); print(", ".join(x.get("name","") for x in c if x.get("bucket") not in ("pass","skipping","pending"))); print(len(c))' 2>/dev/null); then
  say FAIL 'cannot parse checks returned by gh'; echo 'VERDICT: BLOCKED'; exit 1
fi
pending=$(printf '%s\n' "$parsed" | sed -n '1p')
failing=$(printf '%s\n' "$parsed" | sed -n '2p')
total=$(printf '%s\n' "$parsed" | sed -n '3p')
if [ "$pending" = 0 ]; then say ok "no pending checks ($total total)"; else say FAIL "$pending check(s) pending -- wait for them to finish"; fail=1; fi
if [ -z "$failing" ]; then say ok 'no failing, cancelled, or unknown checks'; else say FAIL "failing/cancelled/unknown: $failing"; fail=1; fi
# Other workflows report checks of their own, so a number is no proof that the tests ran.
required='["Hook Tests","Lint","Tests","Dist In Sync","Shared Page"]'
if missing=$(printf '%s' "$checks" | jq -r --argjson required "$required" '$required - [.[]|select(.bucket=="pass").name] | join(", ")' 2>/dev/null) && [ -z "$missing" ]; then say ok 'every test and lint job passed'; else say FAIL "not passed or not reported: ${missing:-unreadable}"; fail=1; fi
# An empty array satisfies the all-green check above; review text still needs a human read.
if ! comments=$(gh pr view "$pr" --json comments --jq '[.comments[]]|length' 2>/dev/null); then say FAIL 'cannot retrieve review comments'; fail=1; else say note "$comments review comment(s) -- read them all"; fi
# Review bodies can contain findings even when the review state is not blocking.
if ! reviews=$(gh pr view "$pr" --json reviews --jq '[.reviews[]]|length' 2>/dev/null); then say FAIL 'cannot retrieve PR reviews'; fail=1; else say note "$reviews PR review(s) -- read their bodies"; fi
if ! inline=$(gh api "repos/{owner}/{repo}/pulls/$pr/comments" --jq '.[]|"  inline: \(.path):\(.line // "outdated") \(.user.login)"' 2>/dev/null); then say FAIL 'cannot retrieve inline review comments'; fail=1; elif [ -n "$inline" ]; then printf '%s\n' "$inline"; fi
if [ "$fail" -ne 0 ]; then echo 'VERDICT: BLOCKED'; exit 1; fi
echo 'VERDICT: gate passed -- report result; merge only on explicit current-session instruction'
