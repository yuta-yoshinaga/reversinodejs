#!/usr/bin/env bash
# PreToolUse(Bash) gate: refuse commits that would record invalid or empty work.
#
# Conflict markers can pass tsc because it keeps checking after a parse error,
# and tests may never load the affected module. The production build catches
# them much later in CI, so this hook checks the content that Git will record.
#
# We match only `<<<<<<<` and `>>>>>>>`, never `=======`: this repository uses
# lines of equals signs as Markdown heading underlines. Requiring whitespace
# after the angle markers also avoids matching ordinary prose and shell text.
#
# A denial uses permissionDecision for this tool call. `continue: false` ends
# the whole turn and hides the reason from the agent, which caused the old
# "hook block ended my turn" failures; each guard must explain its denial.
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
# Hooks inspect commands before approval, so avoid running repository-controlled
# git helpers such as core.fsmonitor when the target is another repository.
PROJECT_COMMON=$(git -C "$PROJECT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || {
  echo '{}'
  exit 0
}
TARGET_COMMON=$(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir 2>/dev/null) || {
  echo '{}'
  exit 0
}
if [ "$PROJECT_COMMON" != "$TARGET_COMMON" ]; then
  echo '{}'
  exit 0
fi

cd "$ROOT" || { echo '{}'; exit 0; }

allows_empty=0
if [[ "$cmd" == *--amend* || "$cmd" == *--allow-empty* ]]; then
  allows_empty=1
fi
if [ "$scope" = index ] && [ -z "$(git diff --cached --name-only)" ] && [ "$allows_empty" -eq 0 ]; then
  jq -nc '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:"Blocked: nothing is staged, so this commit would record zero changes. Check git status or pass --allow-empty if intentional."}}'
  exit 0
fi

# Staged blobs are the commit payload for index commits. For worktree commits,
# also inspect unstaged tracked edits and untracked files that Git may add.
check_diff() {
  git diff "$@" -U0 2>/dev/null | awk '
    /^\+\+\+ b\// { file = substr($0, 7); next }
    /^\+(<<<<<<<|>>>>>>>)[ \t]/ {
      if (!(file in seen)) {
        seen[file] = 1
        print file
      }
    }
  '
}

conflicts=''
if [ "$scope" = index ]; then
  conflicts=$(check_diff --cached)
else
  conflicts=$(
    {
      check_diff --cached
      check_diff HEAD
      git ls-files -o --exclude-standard | while IFS= read -r file; do
        if [ -f "$file" ]; then
          awk -v file="$file" '/^(<<<<<<<|>>>>>>>)[ \t]/ { print file; exit }' "$file"
        fi
      done
    } | awk '!seen[$0]++'
  )
fi
if [ -n "$conflicts" ]; then
  jq -nc --arg files "$conflicts" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:("Blocked: staged or commit-target content contains merge conflict markers. Resolve them in:\n"+$files)}}'
  exit 0
fi

echo '{}'
