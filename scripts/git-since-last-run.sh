#!/usr/bin/env bash
# git-since-last-run.sh <project-path> [since-iso]
#
# Prints the project's commit log since the given ISO timestamp (exclusive),
# one commit per line: "<short-sha> <subject>". If no since is given, prints
# the full log. If the path isn't a git repo, prints nothing and exits 0
# (resilient — Phase 2 treats an empty window as zero git-diff signal).
#
# Usage from the skill:
#   SINCE=$(node -e "..." # read lastRun from state.json)
#   ./scripts/git-since-last-run.sh "$PROJECT" "$SINCE"

set -euo pipefail

project="${1:-}"
since="${2:-}"

if [ -z "$project" ]; then
  echo "Usage: git-since-last-run.sh <project-path> [since-iso]" >&2
  exit 2
fi

# Not a git repo → empty output, exit 0
if ! git -C "$project" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  exit 0
fi

if [ -n "$since" ]; then
  # --since is inclusive of the exact timestamp; use a strict filter via --after
  # by going just past it. git log --since is date-based; for a strict "after"
  # we filter commits whose committer date is after `since`.
  git -C "$project" log --after="$since" --pretty=format:'%h %s' 2>/dev/null || true
else
  git -C "$project" log --pretty=format:'%h %s' 2>/dev/null || true
fi
