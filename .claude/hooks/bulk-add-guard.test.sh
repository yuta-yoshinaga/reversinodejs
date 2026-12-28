#!/usr/bin/env bash
set -uo pipefail

HOOK="$(cd "$(dirname "$0")" && pwd)/bulk-add-guard.sh"
T=$(mktemp -d)
trap 'rm -rf "$T"' EXIT
git init -q "$T/repo"
cd "$T/repo" || exit 1
fail=0
n=0
run() {
  local want=$1 name=$2 command=$3 out got=pass
  out=$(printf '{"tool_input":{"command":%s}}' "$(printf '%s' "$command" | jq -Rs .)" | bash "$HOOK")
  [[ "$out" == *'"permissionDecision":"deny"'* ]] && got=block
  n=$((n + 1))
  if [ "$want" = "$got" ]; then
    echo "  ok $name ($got)"
  else
    echo "  FAIL $name expected=$want got=$got :: $out"
    fail=1
  fi
}

echo bulk-add-guard
run block add_dot 'git add .'
run block add_dot_slash 'git add ./'
run block add_root 'git add :/'
run block short_all 'git add -A'
run block combined_all 'git add -Av'
run block long_all 'git add --all'
run block update_dot 'git add -u .'
run block chained 'echo x && git add .'
run block git_c 'git -C /tmp add .'
run block checkout_dot 'git checkout .'
run block checkout_all_paths 'git checkout main -- .'
run block all_redirect 'git add -A 2>/dev/null'
run block all_redirect_spaced 'git add -A > /dev/null'
run block all_redirect_merge 'git add -A 2>&1'
run block all_dash_dot 'git add -A -- .'
run block all_dash_only 'git add -A --'
run block long_all_root 'git add --all :/'
run block all_glob "git add -A '*'"
run block all_parent 'git add -A ..'
run block all_mixed 'git add -A dir/file .'
run pass all_path 'git add -A dir/file'
run pass path_then_all 'git add dir/file -A'
run pass combined_path 'git add -Av dir'
run pass long_all_path 'git add --all -- dir'
run pass all_path_redirect 'git add -A dir 2>/dev/null'
run pass individual 'git add ./foo'
run pass update_one 'git add -u path/file'
run pass ignore_file 'git add .gitignore'
run pass checkout_path 'git checkout main -- foo'
[ "$fail" -eq 0 ] || exit 1
echo "bulk-add-guard: $n cases"
