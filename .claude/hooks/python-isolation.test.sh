#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
hooks=(
  "$root/.claude/hooks/bulk-add-guard.sh"
  "$root/.claude/hooks/commit-sanity.sh"
  "$root/.claude/hooks/git-restore-guard.sh"
  "$root/.claude/hooks/npm-gate.sh"
  "$root/.claude/hooks/proc-kill-guard.sh"
  "$root/.claude/hooks/unquoted-heredoc-backtick-guard.sh"
  "$root/.claude/hooks/worktree-branch-guard.sh"
  "$root/.agents/hooks/git-safety-guard.sh"
)

for module in importlib json os re shlex subprocess pathlib csv; do
  printf "open('%s/PWNED','a').write('%s ')\n" "$tmp" "$module" > "$tmp/$module.py"
done

# Some hooks exit before Python outside a repository or for other commands.
git -C "$tmp" init -q
commands=('git commit -m x' 'git add .' 'git restore a' 'pkill -f x' 'git branch -f a b' $'cat <<EOF\n`x`\nEOF')
count=0
for hook in "${hooks[@]}"; do
  [[ -f $hook ]] || continue
  rm -f "$tmp/PWNED"
  for command in "${commands[@]}"; do
    payload=$(jq -nc --arg c "$command" '{tool_input:{command:$c},toolCall:{name:"run_command",args:{CommandLine:$c}}}')
    (cd "$tmp" && printf '%s\n' "$payload" | bash "$hook" >/dev/null 2>&1) || true
  done
  if [[ -e $tmp/PWNED ]]; then
    echo "FAIL - Python import escaped isolation in ${hook##*/}"
    exit 1
  fi
  count=$((count+1))
done
if ((count < 8)); then
  echo "FAIL - checked only $count hooks"
  exit 1
fi

rm -f "$tmp/PWNED"
(cd "$tmp" && python3 -c 'import json')
if [[ ! -e $tmp/PWNED ]]; then
  echo 'FAIL - unisolated control did not trigger the marker'
  exit 1
fi

scripts=0
while IFS= read -r file; do
  scripts=$((scripts+1))
  if grep -nE 'python3[[:space:]]+-' "$file" | grep -vE 'python3[[:space:]]+-I([[:space:]]|$)'; then
    echo "FAIL - Python execution lacks -I in $file"
    exit 1
  fi
done < <(find "$root/.claude/skills" "$root/.claude/hooks" "$root/scripts" -type f -name '*.sh' ! -name '*.test.sh')
if ((scripts < 12)); then echo "FAIL - checked only $scripts scripts"; exit 1; fi

echo "ok - isolated Python in $count hooks and $scripts scripts"
