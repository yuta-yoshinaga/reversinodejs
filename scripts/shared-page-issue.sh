#!/usr/bin/env bash
set -euo pipefail
body_file=${1:?usage: shared-page-issue.sh <body-file> <title>}
title=${2:?usage: shared-page-issue.sh <body-file> <title>}
issues=$(gh issue list --state open --limit 1000 --json number,title,author,body)
issue=$(printf '%s' "$issues" | jq -c --arg title "$title" '[.[] | select(.title == $title and .author.login == "app/github-actions")][0] // empty')
if [ -s "$body_file" ]; then
  if [ -n "$issue" ]; then
    number=$(printf '%s' "$issue" | jq -r .number)
    if [ "$(printf '%s' "$issue" | jq -r '.body // ""' | tr -d '\r')" != "$(cat "$body_file")" ]; then gh issue edit "$number" --body-file "$body_file"; fi
  else gh issue create --title "$title" --body-file "$body_file"; fi
elif [ -n "$issue" ]; then
  number=$(printf '%s' "$issue" | jq -r .number)
  gh issue comment "$number" --body '対応事項がなくなったため、この issue をクローズします。'
  gh issue close "$number"
fi
