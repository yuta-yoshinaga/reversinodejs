#!/usr/bin/env bash
set -uo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
PASS=0 FAIL=0
check() { local name=$1; shift; if "$@"; then echo "ok - $name"; PASS=$((PASS+1)); else echo "FAIL - $name"; FAIL=$((FAIL+1)); fi; }

setup_repo() {
  rm -rf "$TMP/origin.git" "$TMP/repo" "$TMP/source" "$TMP/bin" "$TMP/gh.log" "$TMP/prs.json"
  mkdir -p "$TMP/source" "$TMP/bin"
  git init -q --bare "$TMP/origin.git"
  git clone -q "$TMP/origin.git" "$TMP/repo"
  git -C "$TMP/repo" config user.name Fixture
  git -C "$TMP/repo" config user.email fixture@example.invalid
  for d in js css images fonts; do mkdir -p "$TMP/source/public/$d" "$TMP/repo/public/$d"; printf 'v2 asset' > "$TMP/source/public/$d/asset.txt"; printf 'old' > "$TMP/repo/public/$d/asset.txt"; done
  printf '%s\n%s\n%s\n' "        Reversi.start('#reversi');" '    <script src="./js/func.js"></script>' '    <meta property="og:image" content="https://reversigo.onrender.com/images/preview.png">' > "$TMP/source/public/index.html"
  printf old > "$TMP/repo/public/index.html"; printf '{}' > "$TMP/source/public/manifest.json"; printf old > "$TMP/repo/public/manifest.json"
  mkdir -p "$TMP/repo/scripts"
  cp "$ROOT/scripts/shared-page-update.sh" "$TMP/repo/scripts/"
  cp "$ROOT/scripts/shared-page.sh" "$TMP/repo/scripts/"
  printf 'v1.0.0\n' > "$TMP/repo/scripts/shared-page.version"
  printf base > "$TMP/repo/README.md"
  git -C "$TMP/repo" add . && git -C "$TMP/repo" commit -qm base && git -C "$TMP/repo" branch -M develop && git -C "$TMP/repo" push -qu origin develop
  printf '[]' > "$TMP/prs.json"
  cat > "$TMP/bin/gh" <<'GH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$GH_LOG"
case "$1 $2" in
  'api repos/yuta-yoshinaga/reversigo/releases/latest') [[ ${GH_FAIL:-} != 1 ]] || exit 9; printf '%s\n' "${LATEST:-v2.0.0}" ;;
  'pr list') cat "$PRS" ;;
  'pr create'|'pr edit') : ;;
  'issue list') [[ ${GH_FAIL:-} != 1 ]] || exit 9; cat "$ISSUES" ;;
  'issue create'|'issue edit'|'issue comment'|'issue close') : ;;
  *) exit 8 ;;
esac
GH
  chmod +x "$TMP/bin/gh"
  export PATH="$TMP/bin:$PATH" GH_LOG="$TMP/gh.log" PRS="$TMP/prs.json" ISSUES="$TMP/issues.json" RUNNER_TEMP="$TMP" SHARED_PAGE_SOURCE="$TMP/source"
  printf '[]' > "$ISSUES"
  LATEST=v2.0.0; GH_FAIL=; export LATEST GH_FAIL
}
invoke() { (cd "$TMP/repo" && bash scripts/shared-page-update.sh "$TMP/report.md"); }
calls_have() { grep -Fq -- "$1" "$GH_LOG"; }

case_release_payload() {
  setup_repo || return 1
  printf changed > "$TMP/repo/README.md"
  invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  [[ $(git -C "$TMP/repo" show -s --format=%ae HEAD) == '41898282+github-actions[bot]@users.noreply.github.com' ]] || return 1
  [[ $(git -C "$TMP/repo" diff-tree --no-commit-id --name-only -r HEAD | sort | tr '\n' ' ') == 'public/css/asset.txt public/fonts/asset.txt public/images/asset.txt public/index.html public/js/asset.txt public/manifest.json scripts/shared-page.version ' ]] || return 1
  [[ $(git -C "$TMP/repo" show HEAD:README.md) == base ]] || return 1
  calls_have 'pr create --base develop --head chore/shared-page --title feat: use the page of reversigo v2.0.0' || return 1
  grep -Fq "features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3']" "$TMP/shared-page-pr.md" && grep -Fq '変更した `public/` のファイル' "$TMP/shared-page-pr.md" && ! grep -q 'check-setting' "$TMP/shared-page-pr.md"
}
case_deleted_payload() {
  setup_repo || return 1
  printf gone > "$TMP/repo/public/js/gone.txt"; git -C "$TMP/repo" add public/js/gone.txt; git -C "$TMP/repo" commit -qm 'add removable file'; git -C "$TMP/repo" push -q origin HEAD:develop; printf current > "$TMP/source/public/js/asset.txt"
  invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  ! git -C "$TMP/repo" cat-file -e HEAD:public/js/gone.txt 2>/dev/null && git -C "$TMP/repo" diff-tree --name-status -r HEAD | grep -Fq $'D\tpublic/js/gone.txt'
}
case_versions() {
  setup_repo || return 1
  for current in v2.0.0 v3.0.0; do printf '%s\n' "$current" > "$TMP/repo/scripts/shared-page.version"; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }; done
  cat "$TMP/report.md"
  printf 'v1.10.0\n' > "$TMP/repo/scripts/shared-page.version"; LATEST=v1.9.0; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  printf 'v1.9.0\n' > "$TMP/repo/scripts/shared-page.version"; LATEST=v1.10.0; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  grep -Fxq v1.10.0 "$TMP/repo/scripts/shared-page.version"
}
case_failures() {
  setup_repo || return 1
  GH_FAIL=1; printf stale > "$TMP/report.md"; ! invoke >/dev/null 2>&1 && [[ ! -s $TMP/report.md ]] || return 1
  GH_FAIL=; LATEST=latest; ! invoke >/dev/null 2>&1 && [[ ! -s $TMP/report.md ]] || return 1
  LATEST=v2.0.0; printf bad > "$TMP/source/public/unknown"; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  grep -Fq 'unknown entry' "$TMP/report.md" && [[ $(git -C "$TMP/repo" rev-parse HEAD) == $(git -C "$TMP/repo" rev-parse origin/develop) ]]
}
case_pr_states() {
  setup_repo || return 1
  for state in OPEN CLOSED; do printf '[{"number":5,"title":"feat: use the page of reversigo v2.0.0","state":"%s","author":{"login":"app/github-actions"},"isCrossRepository":false}]' "$state" > "$PRS"; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }; [[ $(cat "$TMP/repo/public/js/asset.txt") == old ]] || return 1; done
  cat "$TMP/report.md"
  printf '[{"number":6,"title":"feat: use the page of reversigo v2.0.0","state":"OPEN","author":{"login":"human"},"isCrossRepository":false}]' > "$PRS"
  invoke >/dev/null 2>&1 && [[ $(cat "$TMP/repo/public/js/asset.txt") == 'v2 asset' ]] && calls_have 'pr create --base develop'
}
case_edit_existing() {
  setup_repo || return 1
  LATEST=v1.5.0; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  printf '[{"number":8,"title":"feat: use the page of reversigo v1.5.0","state":"OPEN","author":{"login":"app/github-actions"},"isCrossRepository":false}]' > "$PRS"
  printf new > "$TMP/source/public/js/asset.txt"; LATEST=v2.0.0
  invoke >/dev/null && calls_have 'pr edit 8 --title feat: use the page of reversigo v2.0.0'
}
case_no_page_or_human_branch() {
  setup_repo || return 1
  (cd "$TMP/repo" && bash scripts/shared-page.sh sync v2.0.0 >/dev/null) || return 1
  printf 'v1.0.0\n' > "$TMP/repo/scripts/shared-page.version"
  git -C "$TMP/repo" add public/index.html public/manifest.json public/js public/css public/images public/fonts scripts/shared-page.version
  git -C "$TMP/repo" commit -qm same
  git -C "$TMP/repo" push -q origin HEAD:develop
  invoke >/dev/null && grep -Fxq v1.0.0 "$TMP/repo/scripts/shared-page.version" || return 1
  git -C "$TMP/repo" switch -q -c chore/shared-page; printf human > "$TMP/repo/human.txt"; git -C "$TMP/repo" add human.txt; git -C "$TMP/repo" commit -qm human; git -C "$TMP/repo" push -q origin chore/shared-page; human=$(git -C "$TMP/repo" rev-parse HEAD); git -C "$TMP/repo" switch -q develop
  LATEST=v3.0.0; printf changed > "$TMP/source/public/js/asset.txt"; invoke >/dev/null && grep -Fq '人の作業' "$TMP/report.md" && [[ $(git -C "$TMP/repo" ls-remote origin refs/heads/chore/shared-page | cut -f1) == "$human" ]]
}
case_amended_bot() {
  setup_repo || return 1; invoke >"$TMP/update.out" 2>&1 || { cat "$TMP/update.out"; return 1; }
  cat "$TMP/report.md"
  printf human > "$TMP/repo/public/js/asset.txt"; git -C "$TMP/repo" commit -qam amend --amend; git -C "$TMP/repo" push -q --force origin chore/shared-page; human=$(git -C "$TMP/repo" rev-parse HEAD); git -C "$TMP/repo" switch -q develop
  LATEST=v3.0.0; invoke >/dev/null && grep -Fq '人の作業' "$TMP/report.md" && [[ $(git -C "$TMP/repo" ls-remote origin refs/heads/chore/shared-page | cut -f1) == "$human" ]]
}
case_outside_actions() { setup_repo || return 1; unset RUNNER_TEMP; ! invoke >/dev/null 2>&1 && [[ ! -s $GH_LOG ]]; }

check 'new release adds only page payload and creates PR' case_release_payload
check 'removed page files are committed as deletions' case_deleted_payload
check 'same, older and numeric versions are handled' case_versions
check 'invalid release, gh failure and sync failure' case_failures
check 'same open/closed PR skips; human PR does not' case_pr_states
check 'later release edits the existing open PR' case_edit_existing
check 'unchanged page reverts version; human branch is protected' case_no_page_or_human_branch
check 'amended bot commit is protected' case_amended_bot
check 'refuses to run outside Actions' case_outside_actions

setup_repo
body="$TMP/body.md"; printf 'needs update\n' > "$body"
issue_invoke() { bash "$ROOT/scripts/shared-page-issue.sh" "$body" '画面の更新が止まっています'; }
printf '[]' > "$ISSUES"; issue_invoke >/dev/null && calls_have 'issue create --title 画面の更新が止まっています' || FAIL=$((FAIL+1))
printf '[{"number":7,"title":"other","author":{"login":"app/github-actions"},"body":"other"},{"number":42,"title":"画面の更新が止まっています","author":{"login":"app/github-actions"},"body":"old"}]' > "$ISSUES"
issue_invoke >/dev/null && calls_have 'issue edit 42 --body-file' || FAIL=$((FAIL+1))
printf '[{"number":42,"title":"画面の更新が止まっています","author":{"login":"app/github-actions"},"body":"needs update\\n"}]' > "$ISSUES"
before=$(wc -l < "$GH_LOG"); issue_invoke >/dev/null && [[ $(wc -l < "$GH_LOG") -eq $((before+1)) ]] || FAIL=$((FAIL+1))
printf '[{"number":42,"title":"画面の更新が止まっています","author":{"login":"app/github-actions"},"body":"needs update"}]' > "$ISSUES"
printf '' > "$body"
before=$(wc -l < "$GH_LOG"); issue_invoke >/dev/null && [[ $(wc -l < "$GH_LOG") -eq $((before+3)) ]] && calls_have 'issue comment 42' && calls_have 'issue close 42' || FAIL=$((FAIL+1))
printf '[{"number":42,"title":"画面の更新が止まっています","author":{"login":"human"},"body":"old"}]' > "$ISSUES"; printf body > "$body"; issue_invoke >/dev/null && calls_have 'issue create --title 画面の更新が止まっています' || FAIL=$((FAIL+1))
GH_FAIL=1; ! issue_invoke >/dev/null 2>&1 || FAIL=$((FAIL+1)); GH_FAIL=
echo "shared-page-update: $PASS passed, $FAIL failed"
[[ $FAIL -eq 0 ]]
