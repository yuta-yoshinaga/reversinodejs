#!/usr/bin/env bash
# Refuse Git commands that select the entire worktree in one operation.
# Broad add or checkout can capture unrelated files and bypass deliberate review.
set -uo pipefail
SCRIPT_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
payload=$(cat)
cmd=$(printf '%s' "$payload" | jq -r '.tool_input.command // ""')
ROOT=${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}
if [ -z "$ROOT" ]; then
  echo '{}'
  exit 0
fi
result=$(printf '%s' "$cmd" | python3 "$SCRIPT_DIR/lib/commit-scope.py" bulk)
if [ "$result" = bulk ]; then
  jq -nc '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:"Blocked: bulk add or checkout of the whole worktree is not allowed. Specify paths individually."}}'
else
  echo '{}'
fi
