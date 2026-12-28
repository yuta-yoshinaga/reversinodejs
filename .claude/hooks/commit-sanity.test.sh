#!/usr/bin/env bash
set -uo pipefail

if ! command -v jq >/dev/null 2>&1 && [ -x "$HOME/.local/bin/jq" ]; then
  PATH="$HOME/.local/bin:/usr/bin:/bin"
  export PATH
fi
HOOK="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/commit-sanity.sh"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
PROJECT="$TMP/project"
OTHER="$TMP/other"
git init -q "$PROJECT"
git init -q "$OTHER"
for repo in "$PROJECT" "$OTHER"; do
  git -C "$repo" config user.email t@example.com
  git -C "$repo" config user.name test
done

cd "$PROJECT" || exit 1
fail=0
n=0
run() {
  local expect=$1 description=$2 command=$3 out blocked=pass
  out=$(printf '{"tool_input":{"command":%s}}' "$(printf '%s' "$command" | jq -Rs .)" | CLAUDE_PROJECT_DIR="$PROJECT" bash "$HOOK")
  if printf '%s' "$out" | grep -q '"permissionDecision": *"deny"'; then
    blocked=block
  fi
  n=$((n + 1))
  if [ "$expect" = "$blocked" ]; then
    echo "  ok $description ($blocked)"
  else
    echo "  FAIL $description expected=$expect got=$blocked -- $out"
    fail=1
  fi
  if printf '%s' "$out" | grep -q '"continue" *: *false'; then
    echo "  FAIL $description used continue:false"
    fail=1
  fi
}

echo commit-sanity
run pass non_commit 'git status'
run block empty_index 'git commit -m x'
run pass amend 'git commit --amend --no-edit'
run pass allow_empty 'git commit --allow-empty -m x'
printf 'clean\n' > clean.md
printf 'Heading\n=======\n\nBody with <<< and >>> in prose.\n' > underline.md
git add clean.md underline.md
run pass clean_staged 'git commit -m x'
printf '<<<<<<< HEAD\nconflict\n=======\nother\n>>>>>>> branch\n' > conflict.md
git add conflict.md
run block staged_markers 'git commit -m x'
git read-tree --empty
printf '<<<<<<< HEAD\nconflict\n>>>>>>> branch\n' > untracked.md
run block worktree_markers 'git add untracked.md && git commit -m x'
git read-tree --empty
printf 'plain\n' > ordinary.md
git add ordinary.md
run pass index_commit 'git commit -m x'

# Commits in another repository are left alone, whatever this index holds.
git read-tree --empty
printf 'other repo staged\n' > "$OTHER/staged.md"
git -C "$OTHER" add staged.md
run pass cd_other_repo "cd '$OTHER' && git commit -m x"
printf 'second staged file\n' > "$OTHER/second.md"
git -C "$OTHER" add second.md
run pass git_c_other_repo "git -C '$OTHER' commit -m x"


# The hook runs before the command is approved, so it must not start the
# program that another repository names in core.fsmonitor.
MARK="$TMP/fsmonitor-ran"
printf '#!/bin/sh\ntouch "%s"\n' "$MARK" > "$TMP/fsmonitor.sh"
chmod +x "$TMP/fsmonitor.sh"
git -C "$OTHER" -c core.fsmonitor=false commit -qm files
run pass other_repo_empty_index "git -C '$OTHER' commit -m x"
printf 'edited\n' >> "$OTHER/staged.md"
git -C "$OTHER" config core.fsmonitor "$TMP/fsmonitor.sh"
for form in "git -C '$OTHER' commit -m x" "cd '$OTHER' && git commit -m x" \
  "cd '$OTHER' && git add staged.md && git commit -m x" "git -C '$OTHER' commit -am x" \
  "bash -c \"cd '$OTHER' && git commit -m x\""; do
  rm -f "$MARK"
  run pass other_repo_fsmonitor "$form"
  if [ -e "$MARK" ]; then echo "  FAIL ran the fsmonitor of another repository: $form"; fail=1; fi
done
# Started inside the other repository, the project is still the known one.
rm -f "$MARK"
cd "$OTHER" || exit 1
run pass inside_other_repo 'git commit -am x'
cd "$PROJECT" || exit 1
if [ -e "$MARK" ]; then echo '  FAIL ran the fsmonitor from inside another repository'; fail=1; fi
rm -f "$MARK"
git -C "$OTHER" status >/dev/null 2>&1
if [ ! -e "$MARK" ]; then echo '  FAIL fixture: git status does not run the fsmonitor'; fail=1; fi

# A linked worktree belongs to the same repository, so its commits are checked.
git add ordinary.md
git commit -qm base
git worktree add -q -b linked "$TMP/linked"
printf '<<<<<<< HEAD\nconflict\n>>>>>>> branch\n' > "$TMP/linked/conflict.md"
git -C "$TMP/linked" add conflict.md
run block linked_worktree_markers "git -C '$TMP/linked' commit -m x"

[ "$fail" -eq 0 ] || exit 1
echo "commit-sanity: $n cases"
