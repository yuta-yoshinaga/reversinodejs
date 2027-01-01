#!/usr/bin/env bash
# Wait until a site runs the expected commit, or an older one with the same site files:
# Render deploys only when one of these files changes. Fail if it does not in time.
# Usage: verify-deploy.sh <base-url> <commit-sha> [timeout-seconds]
set -euo pipefail

url=${1:?base URL is required}
want=${2:?commit SHA is required}
timeout=${3:-600}
[[ $want =~ ^[0-9a-f]{40}$ ]] || { echo "not a full commit SHA: $want" >&2; exit 2; }

# Everything the server is built from and serves. The build filter of the Render service
# must list the same paths. A path missing there leaves the site on the old version.
site_files=(package.json package-lock.json .node-version tsconfig.json src public)

# have finds a commit here or on GitHub, for example a merge that was just made there.
have() { git cat-file -e "$1^{commit}" 2>/dev/null || git fetch -q origin "$1" 2>/dev/null; }

same_site() {
  [[ $1 =~ ^[0-9a-f]{40}$ ]] && have "$1" && have "$want" &&
    git diff --quiet "$1" "$want" -- "${site_files[@]/#/:/}"
}

deadline=$((SECONDS + timeout))
while :; do
  # Without -f, a build that has no /version would look like a revision.
  got=$(curl -fsS --max-time 60 "$url/version" 2>/dev/null) || got="no answer"
  if [ "$got" = "$want" ]; then
    echo "$url runs $want"
    exit 0
  fi
  if same_site "$got"; then
    echo "$url runs $got, which has the same site files as $want: no deploy was needed"
    exit 0
  fi
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "$url runs '$got', want $want" >&2
    exit 1
  fi
  sleep 10
done
