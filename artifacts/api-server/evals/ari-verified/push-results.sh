#!/usr/bin/env bash
# Publishes the eval output in .claude/hillclimb/ari-verified*/ as its own git
# branch, without touching the current branch or working tree. It works in a
# throwaway worktree, so running dev servers never see a branch switch.
#
#   bash artifacts/api-server/evals/ari-verified/push-results.sh
#
# Prints the branch name on success.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
ls -d .claude/hillclimb/ari-verified* >/dev/null 2>&1 || { echo "no eval output under .claude/hillclimb" >&2; exit 2; }
BRANCH="eval-results/ari-verified-$(date -u +%Y%m%d-%H%M%S)"
TMP="$(mktemp -d)"
cleanup() { git worktree remove --force "$TMP" >/dev/null 2>&1 || true; rm -rf "$TMP"; }
trap cleanup EXIT
git worktree add --quiet --detach "$TMP" HEAD
mkdir -p "$TMP/.claude/hillclimb"
cp -R .claude/hillclimb/ari-verified* "$TMP/.claude/hillclimb/"
git -C "$TMP" add --force .claude/hillclimb
git -C "$TMP" -c user.name="Ari eval" -c user.email="eval@aribots.local" commit --quiet -m "Ari eval output $(date -u +%Y-%m-%dT%H:%MZ)"
git -C "$TMP" push --quiet origin "HEAD:refs/heads/$BRANCH"
echo "pushed $BRANCH"
