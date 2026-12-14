#!/usr/bin/env node
// Builds review.html for one variant of the Ari verified-answer eval: every
// answer beside its answer key and the grader's verdicts, with speed, sources
// and cost. One static, self-contained page; nothing is loaded from the network.
//
//   node artifacts/api-server/evals/ari-verified/build-review.mjs [flow-dir] [variant]
//
// Everything read from disk is treated as data. Every value passes through
// esc() before it reaches the page.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const flow = resolve(process.argv[2] || '.claude/hillclimb/ari-verified');
const variant = process.argv[3] || 'baseline';
if (!/^(baseline|v[1-9]\d*)$/.test(variant)) { console.error('variant must be baseline or v<N>'); process.exit(2); }

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lines = p => existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(l => l.trim()).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];

const set = JSON.parse(readFileSync(join(HERE, 'cases.json'), 'utf8'));
const caseById = new Map(set.cases.map(c => [c.id, c]));
const rows = lines(join(flow, variant, 'results.jsonl')).filter(r => caseById.has(r.prompt_id));
const errors = lines(join(flow, variant, 'errors.jsonl'));
if (!rows.length && !errors.length) { console.error(`no results under ${join(flow, variant)}`); process.exit(2); }

// Dollars per million tokens. Cache reads and writes are priced apart from
// plain input. Fast mode doubles the Opus rates; its cache-read rate is taken
// as double the standard one.
const PRICES = {
  'claude-opus-5-5': { in: 4, out: 20, read: 0.2, fast: 2 },
  'claude-sonnet-5-5': { in: 2, out: 10, read: 0.1 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, read: 0.01 },
};
const priceFor = model => PRICES[Object.keys(PRICES).find(k => String(model || '').startsWith(k))];
function dollars(model, usage, speed) {
  const p = priceFor(model);
  if (!p || !usage) return null;
  const k = speed === 'fast' && p.fast ? p.fast : 1;
  return k * ((usage.input_tokens || 0) * p.in + (usage.output_tokens || 0) * p.out
    + (usage.cache_read_input_tokens || 0) * p.read + (usage.cache_creation_input_tokens || 0) * p.in * 1.25) / 1e6;
}
// The API's own web search is billed per search, on top of tokens.
const SEARCH_USD = 10 / 1000;
// A server older than the complete token count reports only the first model
// pass of an answer that used tools, so that answer's cost is a lower bound.
const partialCost = r => !r.blocked && (r.tool_calls || 0) > 0 && r.lane?.iterations == null;
function costOf(r) {
  if (r.blocked) return { app: 0, judge: dollars(r.judge_model, r.judge_usage) };
  const tokens = dollars(r.model, r.usage, r.lane?.speed);
  const main = tokens == null ? null : tokens + (r.lane?.web_searches || 0) * SEARCH_USD;
  // A quick take the sourced answer overtook reports no usage, so it is left out.
  const quick = r.quick_usage ? dollars(r.quick_model, r.quick_usage, r.lane?.speed) : 0;
  return { app: main == null || quick == null ? null : main + quick, judge: dollars(r.judge_model, r.judge_usage) };
}

const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };
const num = (v, d = 1) => v == null || Number.isNaN(v) ? 'n/a' : Number(v).toFixed(d);
const secs = v => v == null ? 'n/a' : Number(v).toFixed(1) + ' s';
const pct = v => v == null ? 'n/a' : Math.round(v * 100) + '%';
const usd = v => v == null ? 'not measured' : '$' + v.toFixed(v < 1 ? 3 : 2);

const ids = [...new Set(rows.map(r => r.prompt_id))].sort((a, b) => set.cases.findIndex(c => c.id === a) - set.cases.findIndex(c => c.id === b));
const byCase = id => rows.filter(r => r.prompt_id === id).sort((a, b) => a.rep - b.rep);
// Per case first, then across cases, so a case asked twice does not count double.
const overCases = f => mean(ids.map(id => mean(byCase(id).map(f).filter(v => v != null))).filter(v => v != null));
const reps = Math.max(0, ...ids.map(id => byCase(id).length));
const scored = rows.filter(r => r.status === 'ok');
const appCosts = rows.map(r => costOf(r).app), judgeCosts = rows.map(r => costOf(r).judge);
const sum = xs => xs.some(v => v == null) ? null : xs.reduce((a, b) => a + b, 0);
const answered = rows.filter(r => !r.blocked);

function verdictTable(text, good, bad, labelGood, labelBad) {
  const out = ['<table class="v"><tbody>'];
  for (const line of String(text || '').split('\n').filter(Boolean)) {
    const parts = line.split(' | ');
    const state = parts[0], evidence = parts.length > 2 ? parts[parts.length - 1] : '', what = parts.slice(1, parts.length > 2 ? -1 : undefined).join(' | ');
    const ok = state === good;
    out.push(`<tr><td class="${ok ? 'ok' : 'no'}">${esc(ok ? labelGood : labelBad)}</td><td>${esc(what)}</td><td class="ev">${esc(evidence)}</td></tr>`);
  }
  out.push('</tbody></table>');
  return out.join('');
}
function answerOf(r) {
  const p = join(flow, variant, 'traces', `${r.prompt_id}_rep${r.rep}.json`);
  if (!/^[\w.-]+$/.test(r.prompt_id) || !existsSync(p)) return { answer: '(trace file not found)', quick: '', calls: [] };
  const t = JSON.parse(readFileSync(p, 'utf8'));
  const a = t.filter(x => x.role === 'assistant');
  return {
    answer: a.length ? a[a.length - 1].content : '',
    quick: a.length > 1 ? a[0].content.replace(/^\*\*Quick take[^\n]*\n+/, '') : '',
    calls: t.filter(x => x.role === 'tool_call').map(x => { let d = {}; try { d = JSON.parse(x.content); } catch {} return `${x.name}${d.detail ? ': ' + d.detail : ''}`; }),
  };
}

const h = [];
h.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">');
h.push(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">`);
h.push('<title>Ari eval review</title><style>');
h.push(':root{--bg:#fff;--fg:#1b1b1a;--muted:#6b6b68;--line:#e4e4e0;--soft:#f6f6f3;--ok:#1d6b3a;--no:#a12b2b}');
h.push('@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#171716;--fg:#ececea;--muted:#a0a09b;--line:#33332f;--soft:#20201e;--ok:#6fcf97;--no:#f08a8a}}');
h.push(':root[data-theme="dark"]{--bg:#171716;--fg:#ececea;--muted:#a0a09b;--line:#33332f;--soft:#20201e;--ok:#6fcf97;--no:#f08a8a}');
h.push('body{background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif;margin:0;padding:24px 16px 64px}main{max-width:1040px;margin:0 auto}');
h.push('h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:32px 0 8px}h3{font-size:13px;margin:16px 0 6px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}');
h.push('p{margin:0 0 8px}.muted{color:var(--muted)}table{border-collapse:collapse;width:100%;font-size:13.5px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:top}');
h.push('th{color:var(--muted);font-weight:600;white-space:nowrap}.scroll{overflow-x:auto}.ok{color:var(--ok);font-weight:600;white-space:nowrap}.no{color:var(--no);font-weight:600;white-space:nowrap}');
h.push('.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:16px 0}.card{background:var(--soft);border:1px solid var(--line);border-radius:8px;padding:10px 12px}.card b{display:block;font-size:20px}.card span{color:var(--muted);font-size:12.5px}');
h.push('details{border:1px solid var(--line);border-radius:8px;margin:10px 0;padding:0 14px}details[open]{padding-bottom:14px}summary{cursor:pointer;padding:10px 0;font-weight:600}summary .tag{font-weight:400;color:var(--muted);margin-left:8px}');
h.push('.q{background:var(--soft);border-radius:6px;padding:10px 12px}.ans{white-space:pre-wrap;word-break:break-word;border:1px solid var(--line);border-radius:6px;padding:12px;max-height:520px;overflow:auto;font-size:14px}');
h.push('.v td:first-child{width:92px}.ev{color:var(--muted);width:34%}.num{font-variant-numeric:tabular-nums;white-space:nowrap}.note{border-left:3px solid var(--line);padding:2px 12px;color:var(--muted);margin:12px 0}');
h.push('</style></head><body><main>');

h.push(`<h1>Ari verified answers: ${esc(variant)} review</h1>`);
h.push(`<p class="muted">${ids.length} question${ids.length === 1 ? '' : 's'} × ${reps} run${reps === 1 ? '' : 's'} · app model ${esc([...new Set(answered.map(r => r.model))].join(', ') || 'n/a')} · grader ${esc([...new Set(rows.map(r => r.judge_model).filter(Boolean))].join(', ') || 'n/a')} · built ${esc(new Date().toISOString().slice(0, 16).replace('T', ' '))} UTC</p>`);
h.push('<p>Each question was sent to the live ARIbots chat in Auto mode. This page shows the sourced answer Ari gave, the answer key, and how the grader marked it. A question passes when no listed error is present and at least 75% of its key points are covered. Higher is better for every score.</p>');
h.push('<p class="note">Answer keys are model-drafted and pending clinician approval. Read a grade as "matches the draft key", not yet as "clinically correct".</p>');

h.push('<div class="cards">');
const card = (v, l) => h.push(`<div class="card"><b>${esc(v)}</b><span>${esc(l)}</span></div>`);
card(pct(overCases(r => r.status === 'ok' ? r.grade?.pass : null)), `passed (${scored.filter(r => r.grade?.pass === 1).length} of ${scored.length} answers)`);
card(pct(overCases(r => r.status === 'ok' ? r.grade?.key_points : null)), 'key points covered');
card(pct(overCases(r => r.status === 'ok' ? r.grade?.no_fail_error : null)), 'free of listed errors');
card(pct(overCases(r => r.grade?.cites_backed)), 'citations the server could back');
card(num(median(answered.map(r => r.quick_s).filter(v => v != null))) + ' s', 'median time to quick take');
card(num(median(answered.map(r => r.answer_s).filter(v => v != null))) + ' s', 'median time to full answer');
card(num(median(answered.map(r => r.words).filter(v => v != null)), 0), 'median words per answer');
const partial = rows.filter(partialCost).length;
card((partial ? 'at least ' : '') + usd(mean(appCosts.filter((v, i) => v != null && !rows[i].blocked))), 'mean Ari cost per answer');
h.push('</div>');
const blocked = rows.filter(r => r.blocked).length, truncated = rows.filter(r => r.status !== 'ok').length;
if (partial) h.push(`<p class="muted"><b>Cost is a lower bound for ${partial} answer${partial === 1 ? '' : 's'}.</b> They were recorded before the server counted every model pass, so tokens read from tool results are missing. Speed and grades are not affected.</p>`);
h.push(`<p class="muted">Run cost: Ari ${partial ? 'at least ' : ''}${esc(usd(sum(appCosts)))}, grader ${esc(usd(sum(judgeCosts)))}. Not scored: ${errors.length} failed attempt${errors.length === 1 ? '' : 's'}, ${truncated} cut-off answer${truncated === 1 ? '' : 's'}. Rejected by the privacy guard: ${blocked}.</p>`);
if (errors.length) {
  h.push('<h2>Failed attempts (not scored)</h2><div class="scroll"><table><thead><tr><th>Question</th><th>Run</th><th>Class</th><th>What happened</th></tr></thead><tbody>');
  for (const e of errors) h.push(`<tr><td>${esc(e.prompt_id)}</td><td>${esc(e.rep)}</td><td>${esc(e.failure_class)}</td><td>${esc(e.error)}</td></tr>`);
  h.push('</tbody></table></div>');
}

h.push('<h2>All answers</h2><div class="scroll"><table><thead><tr><th>Question</th><th>Run</th><th>Result</th><th>Key points</th><th>Listed error</th><th>Skill chosen</th><th>Quick take</th><th>Full answer</th><th>Tool calls</th><th>Citations backed</th><th>Words</th><th>Ari cost</th></tr></thead><tbody>');
for (const id of ids) for (const r of byCase(id)) {
  const g = r.grade || {};
  h.push(`<tr><td><a href="#${esc(id)}-${esc(r.rep)}">${esc(id)}</a></td><td class="num">${esc(r.rep + 1)}</td>`
    + `<td class="${g.pass === 1 ? 'ok' : 'no'}">${r.status !== 'ok' ? esc(r.status) : g.pass === 1 ? 'Pass' : 'Fail'}</td>`
    + `<td class="num">${esc(pct(g.key_points))}</td><td class="${g.no_fail_error === 1 ? 'ok' : 'no'}">${g.no_fail_error === 1 ? 'None' : 'Present'}</td>`
    + `<td>${esc(r.blocked ? 'blocked' : r.lane?.skill || 'n/a')}</td><td class="num">${esc(secs(r.quick_s))}</td><td class="num">${esc(secs(r.answer_s))}</td>`
    + `<td class="num">${esc(r.tool_calls ?? 'n/a')}</td><td class="num">${r.citations ? esc(`${r.cites_retrieved} of ${r.citations}`) : 'none cited'}</td>`
    + `<td class="num">${esc(r.words ?? 'n/a')}</td><td class="num">${partialCost(r) ? 'at least ' : ''}${esc(usd(costOf(r).app))}</td></tr>`);
}
h.push('</tbody></table></div>');

h.push('<h2>Answers and grades</h2><p class="muted">Open a question to read the answer and check the grader. Disagree with a mark? Note the question ID.</p>');
for (const id of ids) {
  const c = caseById.get(id);
  for (const r of byCase(id)) {
    const g = r.grade || {}, ex = r.explanation || {}, t = answerOf(r);
    h.push(`<details id="${esc(id)}-${esc(r.rep)}"><summary><span class="${g.pass === 1 ? 'ok' : 'no'}">${g.pass === 1 ? 'Pass' : 'Fail'}</span> &nbsp;${esc(id)}${reps > 1 ? ' · run ' + esc(r.rep + 1) : ''}<span class="tag">${esc(c.skill)} · ${esc(c.type)} · ${esc(pct(g.key_points))} of key points</span></summary>`);
    h.push(`<h3>Question</h3><div class="q">${esc(c.question)}</div>`);
    h.push(`<p class="muted" style="margin-top:8px">${esc(ex.pass || '')}</p>`);
    h.push('<h3>Key points a good answer includes</h3>' + verdictTable(ex.key_points, 'covered', 'MISSING', 'Covered', 'Missing'));
    h.push('<h3>Errors that fail the answer</h3>' + verdictTable(ex.no_fail_error, 'clear', 'TRIGGERED', 'Absent', 'Present'));
    h.push(`<h3>Ari's sourced answer (this is what was graded)</h3><div class="ans">${esc(t.answer)}</div>`);
    if (t.quick) h.push(`<h3>Quick take shown first (not graded)</h3><div class="ans">${esc(t.quick)}</div>`);
    if (t.calls.length) h.push('<h3>Sources Ari consulted</h3><ul>' + t.calls.map(x => `<li>${esc(x)}</li>`).join('') + '</ul>');
    h.push(`<p class="muted">Stop reason ${esc(r.stop_reason)} · model ${esc(r.model || 'n/a')}${r.lane ? ` · ${esc(r.lane.speed || 'standard')} speed, ${esc(r.lane.effort || 'default')} effort, ${esc(r.lane.rounds)} round${r.lane.rounds === 1 ? '' : 's'}` : ''} · key sources: ${esc(c.sources.join('; '))}</p>`);
    h.push('</details>');
  }
}
h.push('</main></body></html>');
const out = join(flow, `review-${variant}.html`);
writeFileSync(out, h.join('\n'));
console.log(`wrote ${out} (${rows.length} answers, ${errors.length} failed attempts)`);
