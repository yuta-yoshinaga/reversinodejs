#!/usr/bin/env bash
set -uo pipefail
exec bash "$(dirname "$0")/../../.agents/hooks/git-safety-guard.test.sh"
