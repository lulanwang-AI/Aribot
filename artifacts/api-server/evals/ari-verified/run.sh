#!/usr/bin/env bash
# Runs the Ari verified-answer eval. Call it from anywhere inside the repository.
#
#   bash artifacts/api-server/evals/ari-verified/run.sh <variant> <reps> [runner flags]
#
#   variant   baseline, or v1, v2, ... for a later version of the app
#   reps      how many times each question is asked
#
# Needs ANTHROPIC_API_KEY for the grader. The app itself is reached over HTTPS
# at ARI_EVAL_BASE_URL (default https://aribots.online).
# Optional: ARI_EVAL_ONLY=abx-03,rx-01 runs just those questions.
#
# Output goes to .claude/hillclimb/ari-verified/, which git ignores.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
DIR=artifacts/api-server/evals/ari-verified
# ARI_EVAL_SELFTEST=oracle|null|trap checks the grader on synthetic answers and
# writes to its own folder, so it never mixes with real results.
FLOW=.claude/hillclimb/ari-verified${ARI_EVAL_SELFTEST:+-selftest-$ARI_EVAL_SELFTEST}
# ARI_EVAL_REPLAY=<earlier variant dir> re-grades that run's saved answers without
# asking Ari again, writing to its own folder so the original grades are kept.
if [ -n "${ARI_EVAL_REPLAY:-}" ]; then FLOW=.claude/hillclimb/ari-verified-regrade; fi
VARIANT="${1:?variant: baseline or v<N>}"
REPS="${2:?reps: how many times to ask each question}"
shift 2
if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -z "${ARI_EVAL_JUDGE_API_KEY:-}" ]; then
  echo "ANTHROPIC_API_KEY is not set, so the grader cannot run." >&2
  exit 2
fi
mkdir -p "$FLOW"
# The flow's _state.json is the tracked definition plus the approved harness sha,
# which is local to this machine and so is kept out of git.
node -e '
  const fs = require("fs");
  const [def, out] = process.argv.slice(1);
  let old = {};
  try { old = JSON.parse(fs.readFileSync(out, "utf8")); } catch {}
  const next = { ...JSON.parse(fs.readFileSync(def, "utf8")) };
  if (old.harness_sha) next.harness_sha = old.harness_sha;
  fs.writeFileSync(out, JSON.stringify(next, null, 2) + "\n");
' "$DIR/flow-state.json" "$FLOW/_state.json"
exec node "$DIR/run-eval.mjs" --flow "$FLOW" --variant "$VARIANT" --model claude-opus-5-5 \
  --reps "$REPS" --concurrency 3 --timeout-s 300 "$@"
