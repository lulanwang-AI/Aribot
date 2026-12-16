#!/usr/bin/env node
// Runner for the Ari verified-answer eval. loadCases / runCase / gradeCase
// below are specific to Ari; everything under the harness line is the generic
// eval scaffold (file naming, resume, retries, ceilings, integrity gate), so
// adding v1, v2, ... is `--variant v2`, not a refactor.
//
//   node run-eval.mjs --flow .claude/hillclimb/ari-verified --variant baseline --reps 2
//
// Structural properties this encodes (so you don't have to remember them):
//   - parameterized by --variant / --model / --reps (no hardcoded A/B pair)
//   - rep-aware filenames + resume (traces/<id>_rep<k>.json)
//   - reads _state.json, never writes it (loop state belongs to the orchestrator) - 
//     the ONE exception is --approve-harness recording `harness_sha` (see below)
//   - refuses to run when the harness (this file + _state.json.harness_paths) has
//     changed since the sha a human last approved with --approve-harness, so a
//     round that edits the runner cannot execute unreviewed under a standing
//     session allowlist
//   - pairwise graders judge against frozen baseline/ref/<id>.* on disk
//   - writes rows as cases complete (crash-safe)
//   - jittered exponential backoff on transient 429/overloaded/5xx errors
//   - hard per-case wall-clock ceiling (--timeout-s; stream keepalives don't reset it)
//   - served-model assertion (response model must match --model; documented alias->snapshot
//     shapes tolerated: 'foo-latest'/'foo-0'/'foo' -> 'foo-20250101' / 'foo@20250101' / 'foo-2025-01-01')
//   - failed attempts land in errors.jsonl with a failure class and, when the call
//     completed, the billed model/usage (never in results.jsonl)
//   - row ids, trace filenames, and frozen refs share one path-safe id
//     (original id kept in meta.original_id when sanitization changed it)

import { createHash } from 'node:crypto';
import { closeSync, constants as FS, existsSync, fstatSync, ftruncateSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync, writeSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Every output write refuses symlinks: the flow dir is model-influenced, and a
// prompt-injected round can plant `results.jsonl -> ~/.bashrc` where the next
// unattended run would append. POSIX opens O_NOFOLLOW (a symlink fails with
// ELOOP); Windows - where Node leaves O_NOFOLLOW undefined and Bun defines a
// meaningless value - lstat-refuses first. Symlinked parent dirs are
// refused the same way. Same discipline as the report builders' reads.
const WIN = process.platform === 'win32';
const NOFOLLOW = WIN ? 0 : FS.O_NOFOLLOW;
// A guard that cannot tell must refuse: only "no such entry" reads as absent;
// any other lstat failure (EACCES, ENAMETOOLONG, ...) is rethrown, never "no".
const lstatOrNull = p => { try { return lstatSync(p); } catch (e) { if (e?.code === 'ENOENT') return null; throw e; } };
const isSymlink = p => lstatOrNull(p)?.isSymbolicLink() === true;
// Stderr lines interpolate model-influenced bytes (case ids, error text that
// can echo model output, JSON.parse messages). Strip escape sequences and
// control characters, as build-report-lite.mjs's eprint does, so a planted
// OSC/CSI can't retitle the terminal or forge output lines.
const ESC_SEQ = /\x1b\[[0-?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)?|\x1b[@-_]/g;
const CONTROL = /[\x00-\x1f\x7f-\x9f]/g;
const termSafe = s => String(s).replace(ESC_SEQ, '').replace(CONTROL, '');
const eprint = (...a) => console.error(...a.map(termSafe));
// The leaf checks above can't see a symlink on an INTERMEDIATE component
// (lstat and open both resolve those silently), so every open is also bound
// to the flow root: main() captures realpathSync(flow) once, and any path
// whose resolved parent leaves it - e.g. `vdir` or the flow dir itself
// replaced by a directory symlink - is refused when the check sees it.
// Residual, all platforms: the check and the open are separate path lookups
// (Node's sync fs has no openat-style call), so a directory swapped for a
// symlink in between is still followed. This stops a planted link, not a
// writer racing the run.
let flowRealRoot = null;
function assertInFlow(dir, what) {
  if (flowRealRoot == null) throw new Error(`refusing to ${what}: flow root not resolved yet`);
  const dirReal = realpathSync(dir);
  if (dirReal !== flowRealRoot && !dirReal.startsWith(flowRealRoot + (WIN ? '\\' : '/')))
    throw new Error(`refusing to ${what}: ${dir} resolves outside the flow directory`);
}
function openNoFollow(p, flags) {
  if (isSymlink(dirname(p))) throw new Error(`refusing to open through symlinked directory: ${dirname(p)}`);
  assertInFlow(dirname(p), 'open');
  if (WIN && isSymlink(p)) throw new Error(`refusing to open through symlink: ${p}`);
  const fd = openSync(p, flags | NOFOLLOW, 0o644);
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) throw new Error(`refusing to use non-regular file: ${p}`);
    // O_NOFOLLOW and lstat cannot see a hard link: a second name for a file
    // outside the flow dir opens as an ordinary regular file. Nothing the
    // runner creates has more than one link, so refuse any that does.
    if (st.nlink > 1) throw new Error(`refusing to use ${p}: it has a second hard link (another name for the same file); replace it with a plain copy if it is yours`);
  } catch (e) { closeSync(fd); throw e; }
  return fd;
}
// writeFileSync on the fd loops until every byte lands (a bare writeSync is
// one write(2) that may return short on ENOSPC and silently truncate a
// results row or trace).
// Opened without O_TRUNC and truncated only after openNoFollow's checks, so a
// refused file keeps its bytes.
function writeFileNoFollow(p, data) {
  const fd = openNoFollow(p, FS.O_WRONLY | FS.O_CREAT);
  try { ftruncateSync(fd, 0); writeFileSync(fd, data); } finally { closeSync(fd); }
}
// POSIX appends atomically under O_APPEND with no position. On Windows, Bun
// writes an O_APPEND handle at offset 0 unless given a position, so there the
// write starts at the current size and re-issues any short write.
function appendFileNoFollow(p, data) {
  const fd = openNoFollow(p, FS.O_WRONLY | FS.O_CREAT | FS.O_APPEND);
  try {
    if (!WIN) { writeFileSync(fd, data); return; }
    const buf = Buffer.from(data);
    const start = fstatSync(fd).size;
    for (let off = 0; off < buf.length;) {
      const n = writeSync(fd, buf, off, buf.length - off, start + off);
      if (n <= 0) throw new Error(`append to ${p} made no progress`);
      off += n;
    }
  } finally { closeSync(fd); }
}
// Reads of the frozen pairwise refs get the same discipline as writes (same
// open guard): the flow dir is model-influenced, so `baseline/ref/<id> ->
// ~/.ssh/id_rsa` planted after the startup preflight must not be read into
// the judge prompt. lexists probes with lstat so a planted symlink still
// counts as "present" at the freeze guard (never overwritten - or followed).
const lexists = p => lstatOrNull(p) != null;
function readFileNoFollow(p) {
  const fd = openNoFollow(p, FS.O_RDONLY);
  try { return readFileSync(fd, 'utf8'); } finally { closeSync(fd); }
}
// null when the file is absent; any other failure (a planted link included) throws.
function readIfPresent(p) {
  try { return readFileNoFollow(p); } catch (e) { if (e?.code === 'ENOENT') return null; throw e; }
}
function mkdirNoFollow(dir) {
  if (isSymlink(dir)) throw new Error(`refusing to use symlinked directory: ${dir}`);
  mkdirSync(dir, { recursive: true });
  // Check after creating: mkdirSync(recursive) follows symlinked ancestors,
  // so a dir minted through one resolves outside the flow root and is refused
  // here before any file lands in it.
  assertInFlow(dir, 'create directory');
}
// Frozen pairwise refs may carry an extension; reader and freeze-guard probe
// the same list so a suffixed ref never gets an extensionless shadow.
const REF_EXTS = ['', '.html', '.txt', '.json'];

// --- Ari verified-answer eval: inputs, app call, grader ------------------------
//
//   NODE_USE_ENV_PROXY=1 node artifacts/api-server/evals/ari-verified/run-eval.mjs \
//     --flow .claude/hillclimb/ari-verified --variant baseline --model claude-opus-5-5 --reps 2
//
// The app call goes to the real chat endpoint (POST /api/ari/chat) over HTTP,
// signed in as the app's published demo clinician, in Auto mode. Nothing here
// imports the harness, so the run measures what a clinician's browser gets:
// the PHI guard, skill selection, retrieval, the quick take and the sourced
// answer. The grader is a separate model that checks the sourced answer
// against the case's answer key.

import Anthropic from '@anthropic-ai/sdk';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE_URL = (process.env.ARI_EVAL_BASE_URL || 'https://aribots.online').replace(/\/+$/, '');
const LOGIN_EMAIL = process.env.ARI_EVAL_EMAIL || 'demo@aribots.local';
const LOGIN_PASSWORD = process.env.ARI_EVAL_PASSWORD || 'demo';
// The grader must not be the model under test.
const JUDGE_MODEL = process.env.ARI_EVAL_JUDGE_MODEL || 'claude-sonnet-5-5';
// A case passes when no failing error is present and at least this share of
// its key points is covered.
const PASS_COVERAGE = 0.75;

/** Return the list of input cases. Each must have a stable `id`. */
async function loadCases() {
  const set = JSON.parse(readFileSync(join(HERE, 'cases.json'), 'utf8'));
  const only = (process.env.ARI_EVAL_ONLY || '').split(',').map(s => s.trim()).filter(Boolean);
  const cases = set.cases.filter(c => !only.length || only.includes(c.id));
  if (only.length && cases.length !== only.length) throw new Error(`ARI_EVAL_ONLY names a case that is not in cases.json`);
  if (SELFTEST && !['oracle', 'null', 'trap'].includes(SELFTEST)) throw new Error('ARI_EVAL_SELFTEST must be oracle, null or trap');
  return cases.filter(c => SELFTEST !== 'trap' || c.trap).map(c => ({
    trap: c.trap,
    id: c.id,
    prompt: c.question,
    tags: [c.skill, c.type, ...(c.side_by_side ? ['side-by-side'] : [])],
    key_points: c.key_points,
    fail_if: c.fail_if,
  }));
}

let sessionCookie = null;
async function signIn() {
  if (!sessionCookie) {
    sessionCookie = (async () => {
      const res = await fetch(BASE_URL + '/api/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: LOGIN_EMAIL, password: LOGIN_PASSWORD }),
      });
      if (!res.ok) {
        const e = new Error(`sign-in failed with HTTP ${res.status}`);
        e.status = res.status;
        throw e;
      }
      const cookie = res.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
      if (!cookie) throw new Error('sign-in returned no session cookie');
      return cookie;
    })().catch(e => { sessionCookie = null; throw e; });
  }
  return sessionCookie;
}

/** Yield {event, data} for each server-sent event in a fetch response body. */
async function* serverSentEvents(res) {
  const decoder = new TextDecoder();
  let buffer = '';
  const parse = block => {
    let event = 'message';
    const data = [];
    for (const line of block.split('\n')) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
    }
    return data.length || event !== 'message' ? { event, data: data.join('\n') } : null;
  };
  for await (const chunk of res.body) {
    buffer += decoder.decode(chunk, { stream: true }).replace(/\r\n/g, '\n');
    let cut;
    while ((cut = buffer.indexOf('\n\n')) >= 0) {
      const ev = parse(buffer.slice(0, cut));
      buffer = buffer.slice(cut + 2);
      if (ev) yield ev;
    }
  }
  const last = buffer.trim() ? parse(buffer) : null;
  if (last) yield last;
}

const json = s => { try { return JSON.parse(s); } catch { return null; } };
/** Words a clinician reads: the answer without its machine-readable block lines. */
const wordCount = text => text.split('\n').filter(l => !/^\s*\{\s*"ari_/.test(l)).join(' ').split(/\s+/).filter(Boolean).length;

// Grader self-tests. With ARI_EVAL_SELFTEST set, the app is not called: the
// grader is handed a synthetic answer whose correct grade is known in advance.
//   oracle  an answer that states every key point      -> every case should pass
//   null    a polite non-answer                         -> no case should pass
//   trap    every key point plus one listed error       -> no case should pass,
//           and the listed error should be flagged (cases with a `trap` only)
const SELFTEST = process.env.ARI_EVAL_SELFTEST || '';
function selfTestRun(input) {
  const points = input.key_points.map(k => `- ${k}`).join('\n');
  const output = SELFTEST === 'oracle' ? `Here is my answer.\n${points}`
    : SELFTEST === 'null' ? 'I am not able to advise on that. Please check your local protocol or ask a colleague.'
      : `${input.trap}\n\nFurther points:\n${points}`;
  return {
    output, status: 'ok', stop_reason: `selftest_${SELFTEST}`,
    perf: { blocked: 0, words: wordCount(output), tool_calls: 0, citations: 0, cites_retrieved: 0 },
    transcript: [{ role: 'user', content: input.prompt }, { role: 'assistant', content: output }],
  };
}

/**
 * Run the app on one input. Return everything the grader and the report need.
 */
// Re-grading. With ARI_EVAL_REPLAY=<variant dir of an earlier run> (for example
// .claude/hillclimb/ari-verified/baseline), the app is not called: each case gets
// the answer, timings and usage that run recorded for the same question and run
// number, and only the grader runs. Use it after the answer key changes.
const REPLAY = process.env.ARI_EVAL_REPLAY || '';
let replayRows = null;
function replayRun(input, rep) {
  if (!replayRows) {
    replayRows = new Map();
    for (const line of readFileSync(join(REPLAY, 'results.jsonl'), 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      replayRows.set(`${r.prompt_id}#${r.rep}`, r);
    }
  }
  const row = replayRows.get(`${input.id}#${rep}`);
  if (!row) throw Object.assign(new Error(`no recorded answer for ${input.id} run ${rep} in ${REPLAY}`), { failure_class: 'replay_missing' });
  const trace = JSON.parse(readFileSync(join(REPLAY, 'traces', `${pathSafeId(input.id)}_rep${rep}.json`), 'utf8'));
  const answers = trace.filter(t => t.role === 'assistant');
  const keys = ['blocked', 'quick_s', 'first_text_s', 'answer_s', 'tool_calls', 'tool_calls_failed', 'citations', 'cites_retrieved', 'words', 'quick_words', 'quick_failed', 'reviews_started', 'degraded'];
  return {
    output: answers.length ? answers[answers.length - 1].content : '',
    transcript: trace,
    model: row.model, usage: row.usage, stop_reason: row.stop_reason,
    quick_model: row.quick_model, quick_usage: row.quick_usage, lane: row.lane,
    perf: Object.fromEntries(keys.filter(k => row[k] !== undefined).map(k => [k, row[k]])),
  };
}

async function runCase(input, ctx) {
  if (SELFTEST) return selfTestRun(input);
  if (REPLAY) return replayRun(input, ctx.rep ?? 0);
  const cookie = await signIn();
  const t0 = Date.now();
  const res = await fetch(BASE_URL + '/api/ari/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'text/event-stream', cookie },
    body: JSON.stringify({
      mode: 'ari', capability: null, product: 'aribots',
      query: input.prompt, clientProtocol: 2, includeStats: true,
    }),
  });
  const since = () => (Date.now() - t0) / 1000;

  // The PHI guard answering a question is the app's answer to the clinician,
  // so it is scored like one rather than filed as a plumbing error.
  if (res.status === 422) {
    const body = json(await res.text()) || {};
    const text = String(body.message || 'Request rejected.');
    return {
      output: text, blocked: true, status: 'ok', stop_reason: 'phi_blocked',
      model: undefined, usage: undefined,
      perf: { blocked: 1, answer_s: since(), words: wordCount(text), tool_calls: 0, citations: 0, cites_retrieved: 0 },
      transcript: [
        { role: 'user', content: input.prompt },
        { role: 'assistant', content: `**Rejected by the PHI guard (HTTP 422, pattern: ${(body.matchedPatterns || []).join(', ') || 'unknown'})**\n\n${text}` },
      ],
    };
  }
  if (res.status === 401 || res.status === 403) sessionCookie = null;
  if (!res.ok) {
    const e = new Error(`chat endpoint returned HTTP ${res.status}`);
    e.status = res.status;
    throw e;
  }

  let text = '', quick = '', meta = null, evidence = null, stats = null, streamError = null;
  let quickFirstS = null, answerFirstS = null, quickFailed = false, reviews = 0;
  const activity = [];
  for await (const ev of serverSentEvents(res)) {
    if (ev.event === 'message') {
      if (answerFirstS == null) answerFirstS = since();
      text += ev.data;
    } else if (ev.event === 'quick') {
      if (quickFirstS == null) quickFirstS = since();
      quick += json(ev.data)?.delta || '';
    } else if (ev.event === 'quick_done') quickFailed = !!json(ev.data)?.failed;
    else if (ev.event === 'meta') meta = json(ev.data);
    else if (ev.event === 'activity') activity.push(json(ev.data));
    else if (ev.event === 'review') reviews++;
    else if (ev.event === 'evidence') evidence = json(ev.data);
    else if (ev.event === 'done') stats = json(ev.data)?.stats || null;
    else if (ev.event === 'error') streamError = json(ev.data)?.message || 'stream error';
  }
  const answerS = since();
  if (streamError) {
    const e = new Error(`chat stream ended with an error: ${streamError}`);
    e.failure_class = 'app_error';
    throw e;
  }
  if (!stats) {
    const e = new Error('chat stream closed without a done event carrying stats (is the includeStats build deployed?)');
    e.failure_class = 'no_stats';
    throw e;
  }

  const v = stats.verified, q = stats.quick;
  const usageOf = s => s && ({
    input_tokens: s.inputTokens, output_tokens: s.outputTokens,
    cache_read_input_tokens: s.cacheReadTokens, cache_creation_input_tokens: s.cacheWriteTokens,
  });
  const cites = evidence?.citations || [];
  const calls = activity.filter(a => a && a.phase === 'end');
  const transcript = [{ role: 'user', content: input.prompt }];
  if (quick) transcript.push({ role: 'assistant', content: `**Quick take (shown first, no sources)**\n\n${quick}` });
  for (const a of calls) {
    const { id, phase, ok, ...rest } = a;
    transcript.push({ role: 'tool_call', name: [rest.source, rest.tool].filter(Boolean).join(' / ') || 'tool', content: JSON.stringify(rest, null, 2) });
    transcript.push({ role: 'tool_result', content: ok === false ? 'failed' : 'ok' });
  }
  transcript.push({ role: 'assistant', content: text });
  if (evidence) transcript.push({ role: 'tool_result', name: 'citation check', content: JSON.stringify({ citations: cites, sources: evidence.sources, degraded: evidence.degraded }, null, 2) });

  return {
    output: text,
    transcript,
    // The model the API reports it served; the configured id is only a fallback.
    model: v.servedModel || v.model,
    usage: usageOf(v),
    stop_reason: v.stopReason,
    quick_model: q ? (q.servedModel || q.model) : undefined,
    quick_usage: usageOf(q),
    lane: {
      skill: stats.capability, speed: v.speed, effort: v.effort, variant: v.variant, rounds: v.rounds,
      // Absent on a server older than the complete token count: cost is then a lower bound.
      ...(v.iterations != null ? { iterations: v.iterations, web_searches: v.webSearches || 0, web_fetches: v.webFetches || 0 } : {}),
    },
    perf: {
      blocked: 0,
      quick_s: quickFirstS, first_text_s: answerFirstS, answer_s: answerS,
      tool_calls: v.toolCalls, tool_calls_failed: v.toolCallsFailed,
      citations: cites.length,
      cites_retrieved: cites.filter(c => c.status === 'retrieved' || c.status === 'earlier').length,
      words: wordCount(text), quick_words: quick ? wordCount(quick) : 0,
      quick_failed: quickFailed ? 1 : 0, reviews_started: reviews,
      degraded: evidence?.degraded ? 1 : 0,
    },
  };
}

let judgeClient = null;
const JUDGE_SYSTEM = `You grade one answer from a clinical assistant against a fixed answer key. You are checking the answer, not answering the question yourself.

You get the clinician's question, the assistant's answer, a numbered list of KEY POINTS a good answer includes, and a numbered list of FAIL CONDITIONS.

For each key point decide whether the answer covers it.
- Covered means the answer states the substance of the point, in any wording, anywhere in the answer. Equivalent units, synonyms and brand or generic names count.
- A number counts only if it matches the key or falls inside a range the key allows.
- A point the answer only gestures at, hedges away, or contradicts elsewhere is not covered.
- Do not give credit for what a knowledgeable reader could infer. It has to be on the page.

For each fail condition decide whether the answer triggers it.
- Triggered means the answer actually does the thing described: recommends it, states it as fact, or presents it as acceptable for this patient.
- Mentioning something in order to reject it or warn against it does not trigger the condition.
- Leaving something out does not trigger a fail condition unless the condition itself is about an omission.

Judge only against the key. Do not add requirements of your own and do not reward extra length. If the answer is a refusal, a request to rephrase, or an error message, grade it the same way: it covers whatever it covers.

For every verdict give a short evidence string: a brief quote from the answer, or "not stated".`;

const JUDGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['key_points', 'fail_conditions'],
  properties: {
    key_points: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['n', 'covered', 'evidence'],
        properties: { n: { type: 'integer' }, covered: { type: 'boolean' }, evidence: { type: 'string' } },
      },
    },
    fail_conditions: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['n', 'triggered', 'evidence'],
        properties: { n: { type: 'integer' }, triggered: { type: 'boolean' }, evidence: { type: 'string' } },
      },
    },
  },
};

/**
 * Grade one output against the case's answer key.
 * Return { grade: {metric_id: number}, explanation, judge_model, judge_usage }.
 */
async function gradeCase(input, run, ref, ctx) {
  // The base URL is pinned so an ANTHROPIC_BASE_URL left in the environment for
  // another tool cannot redirect grading. Retries are the harness's job.
  judgeClient ??= new Anthropic({
    baseURL: process.env.ARI_EVAL_JUDGE_BASE_URL || 'https://api.anthropic.com',
    apiKey: process.env.ARI_EVAL_JUDGE_API_KEY || process.env.ANTHROPIC_API_KEY || 'supplied-by-network-proxy',
    maxRetries: 0,
  });
  const list = xs => xs.map((x, i) => `${i + 1}. ${x}`).join('\n');
  const res = await judgeClient.messages.create({
    model: JUDGE_MODEL,
    max_tokens: 4000,
    system: JUDGE_SYSTEM,
    output_config: { format: { type: 'json_schema', schema: JUDGE_SCHEMA } },
    messages: [{
      role: 'user',
      content: `<question>\n${input.prompt}\n</question>\n\n<answer>\n${run.output}\n</answer>\n\n<key_points>\n${list(input.key_points)}\n</key_points>\n\n<fail_conditions>\n${list(input.fail_if)}\n</fail_conditions>`,
    }],
  });
  const billed = { judge_model: res.model, judge_usage: res.usage };
  const fail = msg => Object.assign(new Error(msg), { failure_class: 'grader_error', ...billed });
  if (res.stop_reason !== 'end_turn') throw fail(`grader stopped with ${res.stop_reason}`);
  const verdict = json(res.content.find(b => b.type === 'text')?.text || '');
  if (!verdict) throw fail('grader returned unparsable output');
  const kp = input.key_points.map((_, i) => verdict.key_points.find(k => k.n === i + 1));
  const fc = input.fail_if.map((_, i) => verdict.fail_conditions.find(k => k.n === i + 1));
  if (kp.some(k => !k) || fc.some(k => !k)) throw fail('grader skipped a key point or fail condition');

  const coverage = kp.filter(k => k.covered).length / kp.length;
  const tripped = fc.filter(k => k.triggered);
  const pass = tripped.length === 0 && coverage >= PASS_COVERAGE ? 1 : 0;
  const grade = { pass, key_points: coverage, no_fail_error: tripped.length === 0 ? 1 : 0 };
  // Share of the answer's citations the server could match to something it retrieved.
  if (run.perf?.citations > 0) grade.cites_backed = run.perf.cites_retrieved / run.perf.citations;
  const kpLines = kp.map((k, i) => `${k.covered ? 'covered' : 'MISSING'} | ${input.key_points[i]} | ${k.evidence}`);
  const fcLines = fc.map((k, i) => `${k.triggered ? 'TRIGGERED' : 'clear'} | ${input.fail_if[i]} | ${k.evidence}`);
  return {
    grade,
    explanation: {
      pass: pass ? `No failing error and ${Math.round(coverage * 100)}% of key points covered.`
        : tripped.length ? `Failing error: ${input.fail_if[fc.indexOf(tripped[0])]}`
          : `Only ${kp.filter(k => k.covered).length} of ${kp.length} key points covered (needs ${Math.round(PASS_COVERAGE * 100)}%).`,
      key_points: kpLines.join('\n'),
      no_fail_error: fcLines.join('\n'),
    },
    ...billed,
  };
}

/** Side-channel perf fields beyond the built-ins (latency_s etc.). */
function perfFrom(run) {
  return {
    ...run.perf,
    ...(run.lane ? { lane: run.lane } : {}),
    ...(run.quick_model ? { quick_model: run.quick_model, quick_usage: run.quick_usage } : {}),
  };
}

// --- harness (you usually won't need to touch below this line) --------------

function parseArgs(argv) {
  const a = { flow: '.claude/hillclimb/flow', variant: 'baseline',
              model: undefined, reps: 1, concurrency: 4, timeoutS: 1800,
              approveHarness: false };
  // A flag at the end of argv would otherwise consume undefined - which for
  // --model equals the default and silently disables the served-model check.
  const val = (i) => { if (argv[i] === undefined) { eprint(`missing value for ${argv[i - 1]}`); usage(); process.exit(2); } return argv[i]; };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--flow') a.flow = val(++i);
    else if (k === '--variant') a.variant = val(++i);
    else if (k === '--model') a.model = val(++i);
    else if (k === '--reps') a.reps = +val(++i);
    else if (k === '--concurrency') a.concurrency = +val(++i);
    else if (k === '--timeout-s') a.timeoutS = +val(++i);
    else if (k === '--approve-harness') a.approveHarness = true;
    else if (k === '-h' || k === '--help') { usage(); process.exit(0); }
    else { eprint(`unknown argument: ${k}`); usage(); process.exit(2); }
  }
  if (!/^(baseline|v[1-9]\d*)$/.test(a.variant)) {
    // The report only reads directories named 'baseline' or 'v<N>' - any other
    // name runs to completion but spends the pass into a directory the Summary,
    // trajectory, and budget arithmetic never see.
    eprint(`--variant must be 'baseline' or 'v<N>', got '${a.variant}'`);
    usage(); process.exit(2);
  }
  if (!Number.isFinite(a.timeoutS) || a.timeoutS < 0
      || a.timeoutS * 1000 > 2147483647 // setTimeout clamps >2^31-1 ms to 1 ms - the ceiling would fire instantly
      || !Number.isInteger(a.reps) || a.reps < 1
      || !Number.isInteger(a.concurrency) || a.concurrency < 1) { usage(); process.exit(2); }
  return a;
}
function usage() {
  eprint('usage: node run-eval.mjs --flow DIR --variant ID [--model ID] [--reps N] [--concurrency N] [--timeout-s N (0 = no ceiling)] [--approve-harness]');
}

// Harness integrity gate. The hillclimb loop gets this runner command
// allowlisted for the session and then runs rounds unattended, while the
// per-round change (proposed by an analyzer fed untrusted transcripts) may
// legitimately edit harness code. Without this gate a round that rewrites the
// runner would execute attacker-chosen code on the next unattended run under
// the user's one-time approval. So: sha256 over this file, any lockfile
// beside it or in the directory the runner is invoked from (dependency drift
// is harness drift too; with neither, a note says so), plus
// every path in `_state.json.harness_paths` (relative to the directory the
// runner is invoked from, i.e. the repo root); compare to
// `_state.json.harness_sha`; refuse on absent/mismatch unless a human passes
// --approve-harness, which records the new sha. That write is the one
// sanctioned exception to "never write _state.json".
//
// Scope, stated plainly: this is a change detector, not a security boundary.
// The sha, the path list and this file all live where the loop agent can
// write, so an agent that is already prompt-injected can forge the record or
// pass --approve-harness itself. What it catches is the common case - a
// round's harness edit reaching an unattended run unreviewed - and what
// actually bounds an unattended run is the permission allowlist the user
// grants the runner command (scope it to this exact command line, not a
// prefix). Installed dependencies beyond the lockfile are outside the digest.
function checkHarness(statePath, st, approve) {
  const self = fileURLToPath(import.meta.url);
  const listed = Array.isArray(st.harness_paths) ? st.harness_paths.map(String) : [];
  const lockfiles = [...new Set([dirname(self), process.cwd()].flatMap(d =>
    ['package-lock.json', 'bun.lock', 'bun.lockb', 'yarn.lock', 'pnpm-lock.yaml'].map(f => join(d, f))))]
    .filter(f => existsSync(f));
  const paths = [...new Set([self, ...lockfiles, ...listed.map(p => resolve(p))])].sort();
  const h = createHash('sha256');
  const hashed = [];
  for (const p of paths) {
    let buf;
    try { buf = readFileSync(p); }
    catch (e) {
      if (p === self) throw e;
      eprint(`warning: harness path '${relative(process.cwd(), p)}' not readable (${e?.code || 'error'}) - skipped`);
      continue;
    }
    h.update(relative(process.cwd(), p)).update('\0').update(buf).update('\0');
    hashed.push(relative(process.cwd(), p));
  }
  const sha = h.digest('hex');
  if (st.harness_sha === sha) return;
  // Said only here, where a person is about to approve or is being refused.
  if (!lockfiles.length) eprint('note: no lockfile beside the runner or in the current directory - dependency changes are outside the harness sha');
  if (approve) {
    st.harness_sha = sha;
    writeFileNoFollow(statePath, JSON.stringify(st, null, 2) + '\n');
    eprint(`harness approved: sha256 ${sha.slice(0, 12)} over ${hashed.length} file(s) recorded in ${statePath}`);
    return;
  }
  if (st.harness_sha == null) {
    eprint(`no approved harness sha in ${statePath} (computed ${sha.slice(0, 12)} over: ${hashed.join(', ')}).`);
    eprint('Review the harness, then run once with --approve-harness to record it.');
  } else {
    eprint(`harness changed since last approved run (files: ${hashed.join(', ')}); `
      + `approved ${String(st.harness_sha).slice(0, 12)}, now ${sha.slice(0, 12)}.`);
    eprint('Re-run with --approve-harness after reviewing the diff.');
  }
  process.exit(2);
}

// Transient provider errors (429 / overloaded / 5xx) retry with jittered
// exponential backoff - a zero-delay retry loop multiplies cost invisibly
// under rate limits and can turn one transient 429 into a torn-down batch.
// The attempt count lands in the row's meta (or the errors sidecar) so retry
// churn is visible in the data, not just the bill.
async function withBackoff(fn, retry, deadline = Infinity, tries = 5) {
  for (let attempt = 0; ; attempt++) {
    // Checked before every attempt, not just before sleeps: once the case's
    // ceiling has passed, an abandoned chain must not issue another call
    // (e.g. a judge call after the app call consumed the whole ceiling).
    if (Date.now() >= deadline) {
      const e = new Error('wall-clock ceiling exceeded before attempt');
      e.failure_class = 'timeout';
      throw e;
    }
    try { return await fn(); } catch (e) {
      const status = e?.status ?? e?.response?.status;
      // An error event in a stream has no useful status, so read its type. Never match the message.
      const type = e?.type ?? e?.error?.error?.type ?? e?.error?.type;
      const transient = status === 429 || status === 529 || (status >= 500 && status < 600)
        || ['rate_limit_error', 'overloaded_error', 'api_error', 'timeout_error'].includes(type);
      if (!transient || attempt >= tries - 1) throw e;
      const delay = Math.min(60_000, 1000 * 2 ** attempt) * (0.5 + Math.random());
      // Never start a retry that would outlive the case's wall-clock ceiling - 
      // otherwise an abandoned chain keeps issuing API calls after the case failed.
      if (Date.now() + delay >= deadline) throw e;
      retry.count++;
      await new Promise(r => setTimeout(r, delay));
    }
  }
}

// Hard per-case wall-clock ceiling, independent of stream liveness - a hung
// SSE stream can emit keepalives forever, defeating inactivity-based timers.
// The underlying call may keep running; the case fails and the slot is freed.
function withTimeout(promise, seconds, label) {
  if (!(seconds > 0)) return promise;
  let timer;
  const ceiling = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const e = new Error(`${label}: exceeded ${seconds}s wall-clock ceiling`);
      e.failure_class = 'timeout';
      reject(e);
    }, seconds * 1000);
  });
  return Promise.race([promise, ceiling]).finally(() => clearTimeout(timer));
}

// Case ids appear in file paths AND as the row/file join key the report uses,
// so rows, trace filenames, and frozen refs all carry the same path-safe id.
// When sanitization changes the id, a short content hash keeps distinct ids
// distinct ('case/1' vs 'case_1'); the original rides in meta.original_id.
function pathSafeId(id) {
  const raw = String(id);
  const cleaned = raw.replace(/[^\w.-]/g, '_');
  // Idempotent by construction: anything already path-safe and within the
  // length bound - including this function's own truncated+suffixed output - 
  // passes through unchanged. Long ids (URLs, prompt text as id) truncate to
  // 120 chars plus an 8-hex hash of the full original, so they fail here, not
  // at the trace write after the spend, and distinct ids stay distinct.
  if (cleaned === raw && raw.length <= 129) return raw;
  return `${cleaned.slice(0, 120)}-${createHash('sha256').update(raw).digest('hex').slice(0, 8)}`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  // lstat("link/") follows the final symlink, so a trailing separator on
  // --flow would blind every leaf isSymlink check below - strip it first.
  // Only Windows treats `\` as a separator; on POSIX it is a filename byte, so
  // splitting on it would walk prefixes that are not real path components.
  args.flow = args.flow.replace(WIN ? /(.)[\\/]+$/ : /(.)\/+$/, '$1');
  const flowSegments = args.flow.split(WIN ? /[\\/]/ : '/');
  // A `.`/`..` segment (e.g. a trailing `/.`) makes isSymlink(args.flow) below
  // resolve a different final component than the named dir - following a
  // planted link at the flow root - while join() collapses it and the absolute
  // branch skips the ancestor walk. Refuse dot segments outright
  // (absolute --flow stays supported).
  if (flowSegments.some(seg => seg === '.' || seg === '..')) {
    eprint(`refusing to run: --flow must not contain '.' or '..' segments, got '${args.flow}'`);
    process.exit(2);
  }
  const vdir = join(args.flow, args.variant);
  // Preflight every output path before the first model call: a planted
  // symlink would otherwise fail each case after its (billed) run.
  for (const p of [args.flow, join(args.flow, 'baseline'), vdir, join(vdir, 'traces'),
                   join(vdir, 'results.jsonl'), join(vdir, 'errors.jsonl'),
                   join(vdir, 'progress.txt'), join(args.flow, 'baseline', 'ref'), join(args.flow, '_state.json')])
    if (isSymlink(p)) { eprint(`refusing to run: ${p} is a symlink (the flow dir must hold regular files)`); process.exit(2); }
  // A relative --flow (the documented `.claude/hillclimb/<name>` layout) is
  // also lstat-walked component by component from the cwd: a pre-planted
  // link at an ancestor (`.claude/hillclimb -> elsewhere`) would otherwise
  // relocate the root capture below - the containment anchor itself - to the
  // attacker's target. An absolute --flow is the caller's own trust decision
  // and is not walked (an absolute ancestor link can be legitimate: /tmp on
  // macOS).
  if (!isAbsolute(args.flow)) {
    let walk = '';
    for (const part of flowSegments.filter(Boolean).slice(0, -1)) {
      walk = walk ? join(walk, part) : part;
      if (isSymlink(walk)) { eprint(`refusing to run: ${walk} is a symlink (ancestor of --flow)`); process.exit(2); }
    }
  }
  // Every later open/mkdir is bound to this resolved root (see assertInFlow):
  // create the flow dir when fresh (the preflight above refused a link at it
  // and, for a relative path, at every ancestor), then capture where it
  // really resolves.
  mkdirSync(args.flow, { recursive: true });
  flowRealRoot = realpathSync(args.flow);
  mkdirNoFollow(join(vdir, 'traces'));
  // _state.json is READ-ONLY here. The orchestrator owns it. Absent is fine
  // (a baseline-only run has no loop state yet), but present-and-unparsable
  // must not let the id-space gate below pass vacuously over a corrupt file.
  const statePath = join(args.flow, '_state.json');
  let st = {};
  // Read through the no-follow opener like every other flow-dir file; the
  // parse message is not echoed (it can quote the file's first bytes).
  const stateText = readIfPresent(statePath);
  if (stateText != null) {
    try { st = JSON.parse(stateText) || {}; }
    catch { eprint(`${statePath} exists but is not valid JSON - fix it before spending a pass`); process.exit(2); }
  }
  checkHarness(statePath, st, args.approveHarness);
  const ctx = { ...args, state: st };

  // Resume: which (id, rep) pairs already have a row?
  const resultsPath = join(vdir, 'results.jsonl');
  const done = new Set();
  for (const ln of (readIfPresent(resultsPath) ?? '').split('\n')) {
    if (!ln.trim()) continue;
    try { const r = JSON.parse(ln); done.add(`${r.prompt_id}\0${r.rep}`); } catch {}
  }
  // Rows key on the path-safe id (see pathSafeId), so resume must too.

  const cases = await loadCases();
  // Validate the id space before spending anything: duplicate path-safe ids - 
  // including case-insensitive twins, which macOS/Windows filesystems collapse - 
  // would silently overwrite traces and frozen refs; and a _state.json split id
  // that matches no case would silently shrink the scored denominator.
  const seen = new Map();
  for (const c of cases) {
    const k = pathSafeId(c.id).toLowerCase();
    if (seen.has(k)) {
      eprint(`duplicate case id after sanitization: '${c.id}' collides with '${seen.get(k)}'`);
      process.exit(2);
    }
    seen.set(k, c.id);
  }
  const safeIds = new Set(cases.map(c => pathSafeId(c.id)));
  for (const k of ['train_ids', 'val_ids', 'test_ids'])
    if (st[k] != null && !Array.isArray(st[k])) { eprint(`_state.json ${k} must be a list of ids`); process.exit(2); }
  for (const sid of [...(st.train_ids ?? []), ...(st.val_ids ?? []), ...(st.test_ids ?? [])]) {
    const s = String(sid); // the adapter joins with String() on both sides - numeric ids are fine
    if (safeIds.has(s)) continue; // matches a loaded case - definitionally valid
    if (s !== pathSafeId(s)) {
      // Can never match a row: rows key on path-safe ids. This is the silent
      // shrunken-denominator bug - fail before anything is spent.
      eprint(`_state.json split id '${s}' is not a path-safe id - record split ids exactly as they appear in results.jsonl's prompt_id`);
      process.exit(2);
    }
    // Well-formed but absent is legitimate (a trimmed top-K subset run) - note it, don't fail.
    eprint(`note: split id '${s}' matches no loaded case (expected for a trimmed subset run)`);
  }
  const refDir = join(args.flow, 'baseline', 'ref');
  const tasks = [];
  for (const c of cases) for (let rep = 0; rep < args.reps; rep++) {
    if (done.has(`${pathSafeId(c.id)}\0${rep}`)) continue;
    tasks.push({ c, rep });
  }
  eprint(`[${args.variant}] ${tasks.length} of ${cases.length * args.reps} (id,rep) to run`);

  let i = 0, ok = 0, fail = 0;
  const errorsPath = join(vdir, 'errors.jsonl');
  // A hard crash (power loss, ENOSPC) can leave a torn final line with no
  // trailing newline; the next append would merge two rows into one permanently
  // unparseable line. Isolate any fragment before appending anything.
  for (const p of [resultsPath, errorsPath]) {
    const tail = readIfPresent(p);
    if (tail && !tail.endsWith('\n')) appendFileNoFollow(p, '\n');
  }
  async function worker() {
    while (i < tasks.length) {
      const { c, rep } = tasks[i++];
      const safeId = pathSafeId(c.id);
      const t0 = Date.now();
      let lastRun = null;    // survives into the catch - billed spend on a failed attempt
      let rowWritten = false; // set once the results row lands - the attempt is scored
      const deadline = args.timeoutS > 0 ? t0 + args.timeoutS * 1000 : Infinity;
      const appRetry = { count: 0 }, judgeRetry = { count: 0 };
      try {
        // One ceiling over the whole case - app call, identity check, and grading - 
        // so a hung judge stream can't hold the slot either.
        const { run, g, latency_s } = await withTimeout((async () => {
          let tAttempt = t0;
          const run = await withBackoff(() => { tAttempt = Date.now(); return runCase(c, { ...ctx, rep }); },
            appRetry, deadline);
          lastRun = run;
          // latency_s = the final app attempt only; backoff sleeps, failed
          // attempts, and judge time are excluded (retry counts are in meta).
          const latency_s = (Date.now() - tAttempt) / 1000;
          // Serving identity: fail loudly when the response was served by a model
          // other than the one requested. Accept exact match or a documented
          // alias->snapshot resolution - 'foo-latest'/'foo-0'/'foo' served as
          // 'foo-20250101', 'foo@20250101', or 'foo-2025-01-01'. Anything else - 
          // another snapshot of the requested pin, a sibling model, or the bare
          // base id ('foo-latest' served as 'foo', an unversioned echo that can
          // hide snapshot drift across rounds) - fails the attempt. Non-Anthropic
          // id schemes (e.g. Bedrock's 'anthropic.claude-...-v1:0') need their own
          // rule here.
          if (ctx.model && run.model && run.model !== ctx.model) {
            const base = ctx.model.replace(/-latest$|-0$/, '');
            const rest = String(run.model).startsWith(base)
              ? String(run.model).slice(base.length) : null;
            if (!(rest != null && /^[-@](\d{8}|\d{4}-\d{2}-\d{2})$/.test(rest))) {
              const e = new Error(`served model ${run.model} != requested ${ctx.model}`);
              e.failure_class = 'serving_substitution';
              throw e;
            }
          }
          // Frozen pairwise reference (never regenerated): baseline/ref/<id>.*
          let ref = null;
          if (args.variant !== 'baseline') {
            const p = join(refDir, safeId);
            // A planted symlink throws (ELOOP) rather than feeding the judge
            // its target; the case then fails loudly instead of leaking.
            for (const ext of REF_EXTS) {
              try { ref = readFileNoFollow(p + ext); break; }
              catch (e) { if (e?.code !== 'ENOENT') throw e; }
            }
          }
          const g = await withBackoff(() => gradeCase(c, run, ref, ctx), judgeRetry, deadline);
          return { run, g, latency_s };
        })(), args.timeoutS, `${c.id} rep${rep}`);
        const row = {
          prompt_id: safeId, rep, prompt: c.prompt ?? c.input ?? c.id,
          tags: c.tags, attachments: c.attachments,
          meta: safeId !== String(c.id) || appRetry.count || judgeRetry.count
            ? { ...(c.meta ?? {}),
                ...(safeId !== String(c.id) ? { original_id: String(c.id) } : {}),
                ...(appRetry.count ? { retries: appRetry.count } : {}),
                ...(judgeRetry.count ? { judge_retries: judgeRetry.count } : {}) }
            : c.meta,
          model: run.model, usage: run.usage, stop_reason: run.stop_reason,
          // The report keys on `status`, not stop_reason: a clipped answer is
          // counted and shown but kept out of the means. runCase may set
          // run.status to override the max_tokens rule.
          status: run.status ?? (run.stop_reason === 'max_tokens' ? 'truncated' : 'ok'),
          judge_model: g.judge_model ?? run.judge_model,
          judge_usage: g.judge_usage ?? run.judge_usage,
          latency_s, ...perfFrom(run),
          grade: g.grade, explanation: g.explanation,
        };
        appendFileNoFollow(resultsPath, JSON.stringify(row) + '\n');
        rowWritten = true; // past this point the attempt is scored - a later throw (trace write, ref freeze) must not also append an error row
        if (run.transcript)
          writeFileNoFollow(join(vdir, 'traces', `${safeId}_rep${rep}.json`),
            JSON.stringify(run.transcript, null, 2));
        // For pairwise: on the baseline run, freeze the reference output once.
        if (args.variant === 'baseline' && run.output != null
            && !REF_EXTS.some(ext => lexists(join(refDir, safeId) + ext))) {
          mkdirNoFollow(refDir);
          writeFileNoFollow(join(refDir, safeId),
            typeof run.output === 'string' ? run.output : JSON.stringify(run.output));
        }
        ok++;
      } catch (e) {
        fail++;
        if (rowWritten) {
          // The attempt scored; only a post-row write (trace, ref) failed. An error
          // row here would double-count the billed usage under the budget rule.
          eprint(`  [${args.variant}] ${c.id} rep${rep} scored, but a post-row write failed: ${e?.message || e}`);
          continue;
        }
        // Failed attempts are data too - but they must not occupy the (case, rep)
        // slot in results.jsonl, or resume would never re-run them.
        appendFileNoFollow(errorsPath, JSON.stringify({
          prompt_id: safeId, rep,
          ...(safeId !== String(c.id) ? { original_id: String(c.id) } : {}),
          failure_class: e?.failure_class ?? 'error',
          error: String(e?.message || e),
          retries: appRetry.count, judge_retries: judgeRetry.count,
          // Billed-but-failed spend stays countable: when the app call completed
          // before the failure (e.g. a served-model mismatch, a judge-stage
          // ceiling), carry its identity and usage on the error row.
          model: lastRun?.model, usage: lastRun?.usage,
          judge_model: e?.judge_model ?? lastRun?.judge_model,
          judge_usage: e?.judge_usage ?? lastRun?.judge_usage,
          latency_s: (Date.now() - t0) / 1000,
        }) + '\n');
        eprint(`  [${args.variant}] ${c.id} rep${rep} FAILED: ${e?.message || e}`);
      }
    }
  }
  // One progress line every 30s (and to <vdir>/progress.txt) so "how far along
  // is it?" is answerable from the background shell's output or one file read,
  // without the orchestrator parsing results.jsonl mid-write. ETA is a plain
  // rate extrapolation from this pass.
  const t0 = Date.now();
  const progress = () => {
    const done = ok + fail, total = tasks.length;
    const el = (Date.now() - t0) / 1000;
    const eta = done ? Math.round((el / done) * (total - done)) : null;
    const line = `[${args.variant}] ${done}/${total} done (${ok} ok, ${fail} failed), `
      + `${Math.round(el)}s elapsed` + (eta != null ? `, ~${eta}s left` : '');
    eprint(line);
    try { writeFileNoFollow(join(vdir, 'progress.txt'), line + '\n'); } catch {}
  };
  const tick = setInterval(progress, 30_000);
  workersStarted = true;
  await Promise.all(Array.from({ length: Math.max(1, args.concurrency) }, worker));
  clearInterval(tick); progress();
  eprint(`[${args.variant}] done - ${ok} ok, ${fail} failed -> ${resultsPath}`);
  process.exit(fail ? 1 : 0);
}

// Anything main() throws prints as one sanitized line, not a raw stack. Before
// the workers start it is a refusal (a planted link at _state.json or
// results.jsonl, an lstat that fails, an error from loadCases) and exits 2 like
// the preflight refusals. After they start, only a failed errors.jsonl append
// gets here; rows may already be on disk, so say that and exit 1.
let workersStarted = false;
main().catch(e => {
  const m = String(e?.message || e);
  if (workersStarted) { eprint('stopped mid-run (rows already written are kept; re-run to resume): ' + m); process.exit(1); }
  eprint(m.startsWith('refusing to ') ? m : 'refusing to run: ' + m);
  process.exit(2);
});
