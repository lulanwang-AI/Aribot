# Ari verified-answer evaluation

Measures how well Ari's sourced answers match a fixed answer key, how fast they arrive, what they cite and what they cost. It also compares Ari with another tool (OpenEvidence by default) on a subset of questions.

Everything here talks to the live app over HTTPS and to the grader model. Runs cost money. Nothing runs a paid call without an explicit flag.

## Files

| File | What it is |
|---|---|
| `cases.json` | 43 questions, each with key points, fail conditions, sources and type. 15 are marked `side_by_side`. |
| `CASES.md` | The same questions as a readable list, built by `render-cases.mjs`. Hand this to the clinician who signs off the keys. |
| `run.sh` | Runs the eval. Wraps `run-eval.mjs` with the right model, concurrency and timeout. |
| `run-eval.mjs` | Sends each question to the live chat, records the answer and stats, and grades it. |
| `build-review.mjs` | Builds `review-<variant>.html`: every answer beside its key and the grader's marks, with speed and cost. |
| `compare.mjs` | Blind side by side against another tool. |
| `push-results.sh` | Publishes a run's output to its own `eval-results/...` branch, so results made in Replit can be read elsewhere. |
| `flow-state.json` | Metrics, prices and the files whose change needs a fresh approval. |

Output goes to `.claude/hillclimb/ari-verified/` at the repository root. Git ignores it.

## How a question is scored

The grader (`claude-sonnet-5-5`) marks each key point covered or not, and each fail condition triggered or not, quoting the answer as evidence.

- **Pass:** no fail condition triggered and at least 75% of key points covered.
- **Key points:** share of key points covered.
- **No fail error:** 1 when no fail condition is triggered.
- **Cites backed:** share of Ari's citations the server matched to a source it retrieved in that turn.

The answer keys are model-drafted. Until a clinician approves them, a pass means "matches the draft key", not "clinically correct".

## Running it

Run from the repository root, in an environment that has `ANTHROPIC_API_KEY` (the Replit workspace does). The app is reached at `ARI_EVAL_BASE_URL`, default `https://aribots.online`, signed in with the demo account unless `ARI_EVAL_EMAIL` and `ARI_EVAL_PASSWORD` are set.

1. **Grader self-tests.** No app calls, grader only. Checks the grader gives full marks to a perfect answer, fails a non-answer, and catches a planted error.
   ```
   ARI_EVAL_SELFTEST=oracle bash artifacts/api-server/evals/ari-verified/run.sh baseline 1 --approve-harness
   ARI_EVAL_SELFTEST=null   bash artifacts/api-server/evals/ari-verified/run.sh baseline 1 --approve-harness
   ARI_EVAL_SELFTEST=trap   bash artifacts/api-server/evals/ari-verified/run.sh baseline 1 --approve-harness
   ```
   Expect oracle near 100% pass, null near 0%, trap 0% "no fail error" on its 8 questions.
   Each self-test keeps its own output folder, so each records its own approval.
2. **Pilot or subset.** `ARI_EVAL_ONLY=rx-09,rx-01 bash .../run.sh baseline 1`
3. **Full baseline.** `bash .../run.sh baseline 2` asks all 43 questions twice. With 86 answers a pass rate moves about 11 points by chance, so treat smaller differences as noise.
4. **Review page.** `node artifacts/api-server/evals/ari-verified/build-review.mjs .claude/hillclimb/ari-verified baseline`
5. **Re-grade after the key changes.** `ARI_EVAL_REPLAY=.claude/hillclimb/ari-verified/baseline bash .../run.sh baseline 2 --approve-harness` grades the saved answers again without asking Ari, into `.claude/hillclimb/ari-verified-regrade/`. About $0.01 per answer.
6. **Later versions of Ari.** Use `v1`, `v2`, and so on as the variant, then compare review pages.

`--approve-harness` records the current version of the runner and the questions. If either changes later, the runner refuses to start until someone looks at the change and passes the flag again.

A run that stops part way resumes where it left off when started again with the same variant.

## Side by side

1. `node artifacts/api-server/evals/ari-verified/compare.mjs template` writes `.claude/hillclimb/ari-verified/compare/answers.json` with the 15 questions.
2. Paste each question into the other tool exactly as written, in a fresh conversation, and paste its whole answer into the file. Fill in `collected_on`.
3. `node .../compare.mjs run` says how many pairs are ready and what they cost. Nothing is sent.
4. `node .../compare.mjs run .claude/hillclimb/ari-verified baseline --approve` grades them and writes `compare-baseline.html`.

Each pair is graded twice with the answers swapped, and a side wins only when both readings agree. Links, Ari's citation records and product names are removed first, but style can still give a source away. Fifteen questions can show a clear gap, not a small one. Check the other product's terms before publishing a comparison.

## Cost

Measured in the 6-question pilot on 2026-12-14:

| Item | Cost |
|---|---|
| Grader, per answer | about $0.01 |
| Ari, per answer | at least $0.19 (the server undercounted tool-use tokens then; fixed the same day) |
| Side by side, per question | about $0.05 (two grader calls) |

Re-measure Ari's cost on a small run before quoting a full-run price.

## Source check and reports

`source-check.json` records a check of every key point against its primary source on 2026-12-15, with a verbatim quote and link for each. Of 157 key points, 126 were confirmed, 28 need a qualifier and 3 were wrong or out of date. 9 of 79 fail conditions need rewording. This is not a clinician review.

- `node build-signoff.mjs cases.json source-check.json signoff.html` builds the clinician sign-off packet.
- `node build-report.mjs cases.json <hillclimb-dir> report.html` builds the full evaluation report.
- `node build-speed.mjs cases.json <run-dir> speed.html` builds the speed report for one run.
- `node build-before-after.mjs cases.json <before-run-dir> <after-run-dir> out.html` compares two runs graded on the same key.
- `node to-pdf.cjs page.html out.pdf "footer label"` turns either into a PDF (needs Playwright with Chromium).

## Clinician sign-off

Send the sign-off packet (or `CASES.md`) to a clinician. For each question they confirm the key points and fail conditions, or mark what to change. Record their name and the date in `cases.json` under `verified`, edit the keys, then run `--approve-harness` again, since the questions changed.
