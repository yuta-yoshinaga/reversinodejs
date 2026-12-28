#!/usr/bin/env bash
set -uo pipefail
exec bash "$(dirname "$0")/lib/commit-scope.test.sh"
