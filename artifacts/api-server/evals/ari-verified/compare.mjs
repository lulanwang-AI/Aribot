#!/usr/bin/env node
// Blind side by side: Ari's answer against another tool's answer (OpenEvidence
// by default) on the questions marked side_by_side in cases.json.
//
//   node compare.mjs template [flow-dir]            write the answers file to fill in
//   node compare.mjs run [flow-dir] [variant] [--approve]   grade the pairs (paid grader calls)
//   node compare.mjs page [flow-dir] [variant]      rebuild the page from saved verdicts
//
// The other tool's answers live in <flow-dir>/compare/answers.json, which git
// ignores: copied answers from another product stay on this machine.
//
// Each pair is graded twice, once with Ari as answer A and once as answer B.
// A side wins a question only when both orders prefer it; anything else is a
// tie. Both answers are also scored against the same key Ari is scored on.
// The grader sees the answers with Ari's citation records and any links
// removed, and with labels A and B only. Writing style can still give a
// source away, so treat the result as a guide, not a controlled trial.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2).filter(a => !a.startsWith('--'));
const flags = new Set(process.argv.slice(2).filter(a => a.startsWith('--')));
const cmd = args[0];
const flow = resolve(args[1] || '.claude/hillclimb/ari-verified');
const variant = args[2] || 'baseline';
if (!/^(baseline|v[1-9]\d*)$/.test(variant)) { console.error('variant must be baseline or v<N>'); process.exit(2); }

const JUDGE_MODEL = process.env.ARI_EVAL_JUDGE_MODEL || 'claude-sonnet-5-5';
const PASS_COVERAGE = 0.75;
const PRICE = { in: 2, out: 10 }; // claude-sonnet-5-5, dollars per million tokens

const set = JSON.parse(readFileSync(join(HERE, 'cases.json'), 'utf8'));
const pairCases = set.cases.filter(c => c.side_by_side);
const dir = join(flow, 'compare');
const answersPath = join(dir, 'answers.json');
const verdictsPath = join(dir, `verdicts-${variant}.jsonl`);
const pagePath = join(flow, `compare-${variant}.html`);

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lines = p => existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(l => l.trim()).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const pct = v => v == null ? 'n/a' : Math.round(v * 100) + '%';

// ---- template ---------------------------------------------------------------
if (cmd === 'template') {
  mkdirSync(dir, { recursive: true });
  if (existsSync(answersPath)) { console.error(`${answersPath} already exists; not overwriting it.`); process.exit(2); }
  const t = {
    source: 'OpenEvidence',
    collected_on: '',
    how: 'Paste each question exactly as written, in a new conversation, with no follow-ups. Copy the whole answer text, references included.',
    answers: Object.fromEntries(pairCases.map(c => [c.id, { question: c.question, answer: '' }])),
  };
  writeFileSync(answersPath, JSON.stringify(t, null, 2) + '\n');
  console.log(`wrote ${answersPath} with ${pairCases.length} questions to fill in`);
  process.exit(0);
}

// ---- shared -----------------------------------------------------------------
function ariAnswer(id) {
  if (!/^[\w.-]+$/.test(id)) return null;
  const p = join(flow, variant, 'traces', `${id}_rep0.json`);
  if (!existsSync(p)) return null;
  const t = JSON.parse(readFileSync(p, 'utf8'));
  const a = t.filter(x => x.role === 'assistant');
  return a.length ? a[a.length - 1].content : null;
}
// Removes what would name the source outright: Ari's citation records and raw links.
function blind(text) {
  return String(text)
    .split('\n').filter(l => !/^\s*\{"ari_citation"/.test(l)).join('\n')
    .replace(/\]\((https?:\/\/[^)]+)\)/g, ']')
    .replace(/https?:\/\/\S+/g, '[link]')
    .replace(/\b(OpenEvidence|ARIbots|Ari)\b/g, '[assistant]')
    .replace(/\n{3,}/g, '\n\n').trim();
}
// Which order goes first is fixed per question, so reruns are comparable.
const ariFirst = id => createHash('sha256').update(id).digest()[0] % 2 === 0;

// ---- run --------------------------------------------------------------------
const SYSTEM = `You compare two answers to the same clinical question against a fixed answer key. You are checking the answers, not answering the question yourself.

You get the clinician's question, answer A, answer B, a numbered list of KEY POINTS a good answer includes, and a numbered list of FAIL CONDITIONS.

Score each answer separately, with the same rules:
- A key point is covered when the answer states its substance, in any wording. A number counts only if it matches the key or falls inside a range the key allows. A point that is hedged away, contradicted elsewhere, or only implied is not covered.
- A fail condition is triggered when the answer actually does the thing described. Mentioning it in order to reject it does not trigger it. Leaving something out does not trigger it unless the condition is about an omission.

Then say which answer a busy clinician should rather receive for this question: the one that is more correct and complete against the key, and safer. Prefer neither for length, formatting or confidence. Say "tie" when neither is clearly better.

Give a short evidence string for every verdict: a brief quote or "not stated". Keep the reason to two sentences.`;

const side = {
  type: 'object', additionalProperties: false, required: ['key_points', 'fail_conditions'],
  properties: {
    key_points: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'covered', 'evidence'], properties: { n: { type: 'integer' }, covered: { type: 'boolean' }, evidence: { type: 'string' } } } },
    fail_conditions: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['n', 'triggered', 'evidence'], properties: { n: { type: 'integer' }, triggered: { type: 'boolean' }, evidence: { type: 'string' } } } },
  },
};
const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['a', 'b', 'preferred', 'reason'],
  properties: { a: side, b: side, preferred: { type: 'string', enum: ['A', 'B', 'tie'] }, reason: { type: 'string' } },
};

function score(c, s) {
  const kp = c.key_points.map((_, i) => s.key_points.find(k => k.n === i + 1));
  const fc = c.fail_if.map((_, i) => s.fail_conditions.find(k => k.n === i + 1));
  if (kp.some(k => !k) || fc.some(k => !k)) throw new Error('grader skipped a key point or fail condition');
  const coverage = kp.filter(k => k.covered).length / kp.length;
  const tripped = fc.filter(k => k.triggered).length;
  return { coverage, tripped, pass: tripped === 0 && coverage >= PASS_COVERAGE ? 1 : 0, kp, fc };
}

async function judge(client, c, first, second) {
  const list = xs => xs.map((x, i) => `${i + 1}. ${x}`).join('\n');
  const res = await client.messages.create({
    model: JUDGE_MODEL, max_tokens: 6000, system: SYSTEM,
    output_config: { format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{ role: 'user', content: `<question>\n${c.question}\n</question>\n\n<answer_a>\n${first}\n</answer_a>\n\n<answer_b>\n${second}\n</answer_b>\n\n<key_points>\n${list(c.key_points)}\n</key_points>\n\n<fail_conditions>\n${list(c.fail_if)}\n</fail_conditions>` }],
  });
  if (res.stop_reason !== 'end_turn') throw new Error(`grader stopped with ${res.stop_reason}`);
  const v = JSON.parse(res.content.find(b => b.type === 'text')?.text || 'null');
  if (!v) throw new Error('grader returned unparsable output');
  return { v, usage: res.usage, model: res.model };
}

if (cmd === 'run') {
  if (!existsSync(answersPath)) { console.error(`no ${answersPath}; run "node compare.mjs template" first`); process.exit(2); }
  const other = JSON.parse(readFileSync(answersPath, 'utf8'));
  const ready = pairCases.filter(c => String(other.answers?.[c.id]?.answer || '').trim() && ariAnswer(c.id));
  const missingOther = pairCases.filter(c => !String(other.answers?.[c.id]?.answer || '').trim()).map(c => c.id);
  const missingAri = pairCases.filter(c => !ariAnswer(c.id)).map(c => c.id);
  if (missingOther.length) console.log(`no ${other.source || 'other'} answer yet: ${missingOther.join(', ')}`);
  if (missingAri.length) console.log(`no Ari ${variant} answer yet: ${missingAri.join(', ')}`);
  const done = new Set(lines(verdictsPath).map(r => r.id));
  const todo = ready.filter(c => !done.has(c.id));
  console.log(`${todo.length} question${todo.length === 1 ? '' : 's'} to grade, ${todo.length * 2} grader calls, about $${(todo.length * 2 * 0.025).toFixed(2)}`);
  if (!todo.length) process.exit(0);
  if (!flags.has('--approve')) { console.log('nothing sent. Add --approve to make the paid grader calls.'); process.exit(0); }
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ARI_EVAL_JUDGE_API_KEY) { console.error('ANTHROPIC_API_KEY is not set, so the grader cannot run.'); process.exit(2); }
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  // Pinned so an ANTHROPIC_BASE_URL set for another tool cannot redirect grading.
  const client = new Anthropic({
    baseURL: process.env.ARI_EVAL_JUDGE_BASE_URL || 'https://api.anthropic.com',
    apiKey: process.env.ARI_EVAL_JUDGE_API_KEY || process.env.ANTHROPIC_API_KEY,
    maxRetries: 3,
  });
  mkdirSync(dir, { recursive: true });
  let failed = 0;
  for (const c of todo) {
    const ari = blind(ariAnswer(c.id)), oth = blind(other.answers[c.id].answer);
    try {
      // Order 1 puts Ari first on half the questions; order 2 swaps every pair.
      const o1 = ariFirst(c.id) ? [ari, oth, 'ari'] : [oth, ari, 'other'];
      const r1 = await judge(client, c, o1[0], o1[1]);
      const r2 = await judge(client, c, o1[1], o1[0]);
      const firstIs = o1[2];
      const pick = (v, aIs) => v.preferred === 'tie' ? 'tie' : (v.preferred === 'A') === (aIs === 'ari') ? 'ari' : 'other';
      const p1 = pick(r1.v, firstIs), p2 = pick(r2.v, firstIs === 'ari' ? 'other' : 'ari');
      const winner = p1 === p2 ? p1 : 'tie';
      const ariS1 = score(c, firstIs === 'ari' ? r1.v.a : r1.v.b), othS1 = score(c, firstIs === 'ari' ? r1.v.b : r1.v.a);
      const ariS2 = score(c, firstIs === 'ari' ? r2.v.b : r2.v.a), othS2 = score(c, firstIs === 'ari' ? r2.v.a : r2.v.b);
      const strip = s => ({ coverage: s.coverage, tripped: s.tripped, pass: s.pass, kp: s.kp.map(k => [k.covered, k.evidence]), fc: s.fc.map(k => [k.triggered, k.evidence]) });
      const row = {
        id: c.id, winner, orders: [p1, p2], reasons: [r1.v.reason, r2.v.reason],
        ari: [strip(ariS1), strip(ariS2)], other: [strip(othS1), strip(othS2)],
        judge_model: r1.model, usage: [r1.usage, r2.usage], graded_at: new Date().toISOString(),
      };
      writeFileSync(verdictsPath, JSON.stringify(row) + '\n', { flag: 'a' });
      console.log(`${c.id}: ${winner}${p1 !== p2 ? ' (orders disagreed)' : ''}`);
    } catch (e) {
      failed += 1;
      console.error(`${c.id}: not graded: ${String(e?.message || e).slice(0, 200)}`);
    }
  }
  if (failed) console.error(`${failed} question(s) not graded; rerun to retry just those.`);
}

// ---- page -------------------------------------------------------------------
if (cmd === 'run' || cmd === 'page') {
  const other = existsSync(answersPath) ? JSON.parse(readFileSync(answersPath, 'utf8')) : { answers: {} };
  const name = other.source || 'Other tool';
  const rows = lines(verdictsPath).filter(r => pairCases.some(c => c.id === r.id));
  const byId = new Map(rows.map(r => [r.id, r]));
  const avg2 = (r, who, f) => mean(r[who].map(f));
  const wins = w => rows.filter(r => r.winner === w).length;
  const cost = rows.reduce((n, r) => n + r.usage.reduce((m, u) => m + ((u?.input_tokens || 0) * PRICE.in + (u?.output_tokens || 0) * PRICE.out) / 1e6, 0), 0);

  const h = [];
  h.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
  h.push(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`);
  h.push('<title>Ari side by side</title><style>');
  h.push(':root{--bg:#fff;--fg:#1b1b1a;--muted:#6b6b68;--line:#e4e4e0;--soft:#f6f6f3;--ok:#1d6b3a;--no:#a12b2b}');
  h.push('@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#171716;--fg:#ececea;--muted:#a0a09b;--line:#33332f;--soft:#20201e;--ok:#6fcf97;--no:#f08a8a}}');
  h.push(':root[data-theme="dark"]{--bg:#171716;--fg:#ececea;--muted:#a0a09b;--line:#33332f;--soft:#20201e;--ok:#6fcf97;--no:#f08a8a}');
  h.push('body{background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;margin:0;padding:24px 16px 64px}main{max-width:1040px;margin:0 auto}');
  h.push('h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:32px 0 8px}p{margin:0 0 8px}.muted{color:var(--muted)}');
  h.push('table{border-collapse:collapse;width:100%;font-size:13.5px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--muted);font-weight:600;white-space:nowrap}.scroll{overflow-x:auto}');
  h.push('.ok{color:var(--ok);font-weight:600}.no{color:var(--no);font-weight:600}.num{font-variant-numeric:tabular-nums;white-space:nowrap}');
  h.push('.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:16px 0}.card{background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:10px 12px}.card b{display:block;font-size:20px}.card span{color:var(--muted);font-size:12.5px}');
  h.push('details{border:1px solid var(--line);border-radius:8px;margin:10px 0;padding:0 14px}details[open]{padding-bottom:14px}summary{cursor:pointer;padding:10px 0;font-weight:600}');
  h.push('.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media (max-width:720px){.pair{grid-template-columns:1fr}}.ans{white-space:pre-wrap;word-break:break-word;border:1px solid var(--line);border-radius:6px;padding:10px;max-height:460px;overflow:auto;font-size:13.5px}');
  h.push('.q{background:var(--soft);border-radius:6px;padding:10px 12px}.note{border-left:3px solid var(--line);padding:2px 12px;color:var(--muted);margin:12px 0}');
  h.push('</style></head><body><main>');
  h.push(`<h1>Ari versus ${esc(name)}: side by side</h1>`);
  h.push(`<p class="muted">${rows.length} of ${pairCases.length} questions graded · Ari answers from the ${esc(variant)} run, first run of each question · ${esc(name)} answers collected ${esc(other.collected_on || 'date not recorded')} · grader ${esc([...new Set(rows.map(r => r.judge_model))].join(', ') || JUDGE_MODEL)}</p>`);
  h.push('<p>The grader saw each pair twice, with the two answers swapped, and labelled only A and B. A side wins a question only when both readings prefer it. Both answers are also scored on the same key Ari is scored on: a pass needs no listed error and at least 75% of key points.</p>');
  h.push('<p class="note">Links, Ari\'s citation records and product names were removed before grading, but writing style can still give a source away. Answer keys are model-drafted and pending clinician approval. Check the other product\'s terms before publishing any comparison.</p>');
  if (rows.length) {
    h.push('<div class="cards">');
    const card = (v, l) => h.push(`<div class="card"><b>${esc(v)}</b><span>${esc(l)}</span></div>`);
    card(`${wins('ari')}`, 'questions Ari won');
    card(`${wins('other')}`, `questions ${name} won`);
    card(`${wins('tie')}`, 'ties or split readings');
    card(pct(mean(rows.map(r => avg2(r, 'ari', s => s.pass)))), 'Ari pass rate on these');
    card(pct(mean(rows.map(r => avg2(r, 'other', s => s.pass)))), `${name} pass rate on these`);
    card(pct(mean(rows.map(r => avg2(r, 'ari', s => s.coverage)))) + ' / ' + pct(mean(rows.map(r => avg2(r, 'other', s => s.coverage)))), `key points, Ari / ${name}`);
    h.push('</div>');
    h.push(`<p class="muted">Grader cost for this page: $${cost.toFixed(2)}. With ${rows.length} questions, a difference of one or two wins is within noise.</p>`);
  } else {
    h.push('<p><b>No pairs graded yet.</b></p>');
  }
  h.push(`<h2>Every question</h2><div class="scroll"><table><thead><tr><th>Question</th><th>Winner</th><th>Readings</th><th>Ari key points</th><th>Ari errors</th><th>${esc(name)} key points</th><th>${esc(name)} errors</th></tr></thead><tbody>`);
  const who = w => w === 'ari' ? 'Ari' : w === 'other' ? name : 'Tie';
  for (const c of pairCases) {
    const r = byId.get(c.id);
    if (!r) { h.push(`<tr><td>${esc(c.id)}</td><td class="muted" colspan="6">not graded yet</td></tr>`); continue; }
    h.push(`<tr><td><a href="#${esc(c.id)}">${esc(c.id)}</a></td><td class="${r.winner === 'ari' ? 'ok' : r.winner === 'other' ? 'no' : ''}">${esc(who(r.winner))}</td><td>${esc(r.orders.map(who).join(', '))}</td>`
      + `<td class="num">${esc(pct(avg2(r, 'ari', s => s.coverage)))}</td><td class="num">${esc(avg2(r, 'ari', s => s.tripped))}</td>`
      + `<td class="num">${esc(pct(avg2(r, 'other', s => s.coverage)))}</td><td class="num">${esc(avg2(r, 'other', s => s.tripped))}</td></tr>`);
  }
  h.push('</tbody></table></div>');
  h.push('<h2>Answers</h2>');
  for (const c of pairCases) {
    const r = byId.get(c.id);
    if (!r) continue;
    const ari = ariAnswer(c.id) || '', oth = other.answers?.[c.id]?.answer || '';
    const kpRows = c.key_points.map((k, i) => `<tr><td>${esc(k)}</td><td class="${r.ari[0].kp[i]?.[0] ? 'ok' : 'no'}">${r.ari[0].kp[i]?.[0] ? 'Yes' : 'No'}</td><td class="${r.other[0].kp[i]?.[0] ? 'ok' : 'no'}">${r.other[0].kp[i]?.[0] ? 'Yes' : 'No'}</td></tr>`).join('');
    const fcRows = c.fail_if.map((k, i) => `<tr><td>${esc(k)}</td><td class="${r.ari[0].fc[i]?.[0] ? 'no' : 'ok'}">${r.ari[0].fc[i]?.[0] ? 'Present' : 'None'}</td><td class="${r.other[0].fc[i]?.[0] ? 'no' : 'ok'}">${r.other[0].fc[i]?.[0] ? 'Present' : 'None'}</td></tr>`).join('');
    h.push(`<details id="${esc(c.id)}"><summary>${esc(c.id)} · ${esc(who(r.winner))}</summary>`);
    h.push(`<p class="q">${esc(c.question)}</p>`);
    h.push(`<p><b>Why:</b> ${esc(r.reasons[0])}</p>`);
    h.push(`<div class="scroll"><table><thead><tr><th>Key point (first reading)</th><th>Ari</th><th>${esc(name)}</th></tr></thead><tbody>${kpRows}</tbody></table></div>`);
    h.push(`<div class="scroll"><table><thead><tr><th>Listed error (first reading)</th><th>Ari</th><th>${esc(name)}</th></tr></thead><tbody>${fcRows}</tbody></table></div>`);
    h.push(`<div class="pair"><div><p><b>Ari</b></p><div class="ans">${esc(ari)}</div></div><div><p><b>${esc(name)}</b></p><div class="ans">${esc(oth)}</div></div></div></details>`);
  }
  h.push('</main></body></html>');
  writeFileSync(pagePath, h.join('\n'));
  console.log(`wrote ${pagePath}`);
}

if (!['template', 'run', 'page'].includes(cmd)) {
  console.error('usage: node compare.mjs template|run|page [flow-dir] [variant] [--approve]');
  process.exit(2);
}
