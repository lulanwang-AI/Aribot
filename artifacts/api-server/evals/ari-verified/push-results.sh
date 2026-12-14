#!/usr/bin/env bash
# Publishes the eval output in .claude/hillclimb/ari-verified*/ as its own git
# branch. It builds the commit in a separate temporary repository, so the
# workspace's own .git folder, branch and working tree are never written to.
#
#   bash artifacts/api-server/evals/ari-verified/push-results.sh
#
# Prints the branch name on success. The branch has no shared history with
# main; it holds only the eval output.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
ls -d .claude/hillclimb/ari-verified* >/dev/null 2>&1 || { echo "no eval output under .claude/hillclimb" >&2; exit 2; }
REMOTE="$(git remote get-url origin)"
# Carry over how this checkout authenticates to its remote.
CFG=()
while IFS= read -r line; do
  [ -n "$line" ] && CFG+=(-c "${line%% *}=${line#* }")
done < <(git config --get-regexp '^(credential|http|url)\.' 2>/dev/null || true)
BRANCH="eval-results/ari-verified-$(date -u +%Y%m%d-%H%M%S)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$TMP/repo/.claude/hillclimb"
cp -R .claude/hillclimb/ari-verified* "$TMP/repo/.claude/hillclimb/"
cd "$TMP/repo"
git init --quiet
git add --force .claude
git -c user.name="Ari eval" -c user.email="eval@aribots.local" commit --quiet -m "Ari eval output $(date -u +%Y-%m-%dT%H:%MZ)"
git "${CFG[@]}" push --quiet "$REMOTE" "HEAD:refs/heads/$BRANCH"
echo "pushed $BRANCH"
