#!/usr/bin/env bash
set -uo pipefail

P="$(cd "$(dirname "$0")" && pwd)/commit-scope.py"
fail=0
n=0
run() {
  local want=$1 label=$2 src=$3 got
  got=$(printf '%s' "$src" | python3 "$P")
  n=$((n + 1))
  if [ "$got" = "$want" ]; then
    echo "  ok $label ($got)"
  else
    echo "  FAIL $label expected=$want got=$got"
    fail=1
  fi
}
bulk_run() {
  local want=$1 label=$2 src=$3 got
  got=$(printf '%s' "$src" | python3 "$P" bulk)
  n=$((n + 1))
  if [ "$got" = "$want" ]; then
    echo "  ok $label ($got)"
  else
    echo "  FAIL $label expected=$want got=$got"
    fail=1
  fi
}

echo commit-scope
run none status 'git status'
run none quoted 'echo "git commit"'
run none printf 'printf git commit'
run none grep 'grep git commit file'
run none heredoc $'cat <<EOF\ngit commit\nEOF'
run none commit_tree 'git commit-tree HEAD^{tree}'
run index commit 'git commit -m x'
run worktree blank_line $'git add a\n\ngit commit -m x'
run worktree and_newline $'git add a &&\ngit commit -m x'
run index semicolon_newline $'git status;\ngit commit -m x'
run index paren_adjacent 'foo;(git commit -m x)'
run none mentioned_after_blank $'echo a\n\necho git commit'
run index quoted_parens 'git commit -m "()"'
run index quoted_semicolon 'git commit -m ";"'
run index escaped_quote "echo don\\'t; git commit -m x"
run index after_comment $'ls # note\ngit commit -m x'
run index comment_apostrophe $'# don\'t panic\ngit commit -m x'
run worktree line_continuation $'git add a && \\\n  git commit -m x'
run none quoted_separator_word 'echo ";" git commit -m x'
run none commented_commit '# git commit -m x'
run index hash_in_message 'git commit -m "fix #12; done"'
run worktree attached_message_path 'git commit -mx file.ts'
run index attached_message 'git commit -mchange'
run index quiet_message 'git commit -qm x'
run worktree quiet_all_message 'git commit -qam x'
run worktree amend_path 'git commit --amend file.ts'
run index amend_message 'git commit --amend -m x'
run index message_looks_like_all 'git commit -m -a'
run index joined_bang 'git status;! git commit -m x'
run index git_c 'git -C dir commit -m x'
run index git_config 'git -c key=value commit -m x'
run index env 'VAR=x git commit -m x'
run index cd_chain 'cd x && git commit -m x'
run index subshell '(git commit -m x)'
run index brace_group '{ git commit -m x; }'
run index bash_c 'bash -c "git commit -m x"'
run index sh_c "sh -c 'git commit -m x'"
run none nested_twice 'bash -c "sh -c \"git commit -m x\""'
run index redirect_pipe 'git commit -m x 2>&1 | tail'
run index redirect_output 'git commit -m x >/dev/null'
run worktree add_first 'git add x && git commit -m x'
run worktree am 'git commit -am x'
run worktree all 'git commit --all'
run worktree path 'git commit -- x'
run worktree plain_path 'git commit -m x file.ts'
msg_cmd=$(printf '%b' 'git commit -F - <<'\''EOF'\''\nmessage\nEOF')
run index heredoc_msg "$msg_cmd"
nested=$(printf '%b' 'git commit -m "$(cat <<'\''EOF'\''\nmessage\nEOF\n)"')
run index sub_heredoc "$nested"
run worktree malformed 'git commit "broken'

bulk_run bulk add_A 'git add -A'
bulk_run bulk add_all 'git add --all'
bulk_run bulk combined_add 'git add -Av'
bulk_run bulk add_dot 'git add .'
bulk_run bulk add_dot_slash 'git add ./'
bulk_run bulk add_root 'git add :/'
bulk_run bulk update_dot 'git add -u .'
bulk_run bulk checkout_dot 'git checkout .'
bulk_run bulk checkout_paths 'git checkout main -- .'
bulk_run safe add_child 'git add ./foo'
bulk_run bulk newline_add_all $'ls\n\ngit add -A'
bulk_run bulk comment_add_all $'ls # all\ngit add -A'
bulk_run safe newline_add_child $'ls\n\ngit add ./foo'
bulk_run safe update_path 'git add -u path/file'
bulk_run safe checkout_path 'git checkout main -- file'

ops=$(printf '%s' 'cd ../repo && git -C nested commit -m x' | python3 "$P" dir)
if [ "$ops" = '[["cd", "../repo"], ["cd", "nested"]]' ] || [ "$ops" = '[["cd", "../repo"], ["cd", "nested"]]' ]; then
  echo '  ok directory operations preserve cd/-C order'
else
  echo "  FAIL directory operations: $ops"
  fail=1
fi
ops=$(printf '%s' 'git -C ignored status && git -C nested commit -m x' | python3 "$P" dir)
[ "$ops" = '[["cd", "nested"]]' ] && echo '  ok only commit git -C affects target' || { echo "  FAIL prior git -C leaked: $ops"; fail=1; }
ops=$(printf '%s' 'bash -c "cd nested && git commit -m x"' | python3 "$P" dir)
[ "$ops" = '[["cd", "nested"]]' ] && echo '  ok directory operations recurse one shell level' || { echo "  FAIL nested directory operations: $ops"; fail=1; }
ops=$(printf '%s' 'cd "$TARGET" && git commit -m x' | python3 "$P" dir)
[ "$ops" = null ] && echo '  ok dynamic directory falls back' || { echo "  FAIL dynamic directory: $ops"; fail=1; }
root=$(mktemp -d)
git init -q "$root/other"
resolved=$(printf '%s' "cd '$root/other' &&"$'\n'"git commit -m x" | python3 "$P" root / 2>/dev/null)
[ "$resolved" = "$(git -C "$root/other" rev-parse --show-toplevel)" ] && echo '  ok root resolves cd target across combined separator' || { echo "  FAIL root target: $resolved"; fail=1; }
rm -rf "$root"
[ "$fail" -eq 0 ] || exit 1
echo "commit-scope: $n cases"
