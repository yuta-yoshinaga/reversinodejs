---
name: land-pr
description: Verify the merge gate for a PR (head SHA, completed checks, required jobs, and reviews read). Use when checking whether a PR is ready to merge.
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "<pr-number>"
---

# Land PR

Run the read-only gate and review its output:

```sh
bash .claude/skills/land-pr/scripts/merge-gate.sh <pr-number> [expected-head-sha]
```

The gate checks that the PR head matches the expected commit, no checks are pending or failing (a pending `renovate/stability-days` does not count: it is only the age of an update), and that Hook Tests, Lint, Tests, and Shared Page passed. Other workflows report checks too, so their number proves nothing.

Read all review comments, including inline comments, and confirm whether outdated comments were addressed:

```sh
gh pr view <pr-number> --json comments --jq '.comments[].body'
gh api repos/{owner}/{repo}/pulls/<pr-number>/comments --jq '.[]|"\(.path):\(.line // "outdated")\n\(.body)\n---"'
```

If any gate condition fails, stop and report it.

Merge only when the user has explicitly instructed you to merge this PR in the current session. Without that instruction, report the gate result and stop. The gate script itself never merges.

A merge to `develop` deploys the Render development site, and a merge to `master` deploys production, when it changes a file of the site (see Git workflow in `CLAUDE.md`). A merge to `master` always creates a GitHub Release, so confirm that separately.
