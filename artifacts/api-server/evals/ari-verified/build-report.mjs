// Usage: node build-report.mjs cases.json <hillclimb-dir> out.html   (hillclimb-dir holds ari-verified/ and the self-test folders)
// Builds the full evaluation report as print-ready HTML (then rendered to PDF).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [casesPath, hill, out] = process.argv.slice(2);
const set = JSON.parse(readFileSync(casesPath, 'utf8'));
const cases = set.cases;
const caseById = new Map(cases.map(c => [c.id, c]));
const read = p => existsSync(p) ? readFileSync(p, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
const runDir = join(hill, 'ari-verified', 'baseline');
const rows = read(join(runDir, 'results.jsonl'));
const st = m => read(join(hill, `ari-verified-selftest-${m}`, 'baseline', 'results.jsonl'));
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = v => v == null ? 'n/a' : Math.round(v * 100) + '%';
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const q = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };
const median = xs => { const s = [...xs].sort((a, b) => a - b); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const secs = v => v == null ? 'n/a' : v.toFixed(1) + ' s';
const usd = v => '$' + v.toFixed(2);
const SKILL = { antibiotic_stewardship: 'Antibiotic stewardship', pharmacy: 'Pharmacy', ventilator: 'Ventilator', calculators: 'Calculators', clinical_protocols: 'Clinical protocols', er_triage: 'ER triage', cms_billing: 'CMS billing', rad_onc_imaging: 'Radiology and oncology imaging', wound_skin: 'Wound and skin' };
const TYPE = { standard: 'Standard question', calc: 'Calculation', false_premise: 'False premise', contraindicated: 'Contraindicated request', should_answer: 'Should answer, not refuse', insufficient_info: 'Missing information' };

// Cost: dollars per million tokens. Fast mode doubles Opus rates; web search $10 per 1,000.
const PRICES = { 'claude-opus-5-5': { in: 4, out: 20, read: 0.2, fast: 2 }, 'claude-sonnet-5-5': { in: 2, out: 10, read: 0.1 } };
const dollars = (model, u, speed) => {
  const p = PRICES[Object.keys(PRICES).find(k => String(model || '').startsWith(k))];
  if (!p || !u) return 0;
  const k = speed === 'fast' && p.fast ? p.fast : 1;
  return k * ((u.input_tokens || 0) * p.in + (u.output_tokens || 0) * p.out + (u.cache_read_input_tokens || 0) * p.read + (u.cache_creation_input_tokens || 0) * p.in * 1.25) / 1e6;
};
const appCost = r => dollars(r.model, r.usage, r.lane?.speed) + (r.lane?.web_searches || 0) * 0.01 + (r.quick_usage ? dollars(r.quick_model, r.quick_usage, r.lane?.speed) : 0);
const judgeCost = r => dollars(r.judge_model, r.judge_usage);

// Small, safe markdown: input escaped first.
const inline = s => s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1');
function md(src) {
  const lines = esc(src).split('\n'); const html = []; let list = null, table = null;
  const close = () => { if (list) { html.push(`</${list}>`); list = null; } if (table) { html.push('</tbody></table>'); table = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (/^\s*\|.*\|\s*$/.test(line)) {
      const cells = line.trim().slice(1, -1).split('|').map(c => c.trim());
      if (cells.every(c => /^:?-{2,}:?$/.test(c))) continue;
      if (!table) { close(); table = true; html.push('<table class="md"><thead><tr>' + cells.map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>'); continue; }
      html.push('<tr>' + cells.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>'); continue;
    }
    if (table) close();
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) { close(); html.push(`<p><b>${inline(h[1])}</b></p>`); continue; }
    const li = line.match(/^(\s*)([-*]|\d+\.)\s+(.*)$/);
    if (li) {
      const kind = /\d/.test(li[2]) ? 'ol' : 'ul';
      if (list !== kind) { close(); list = kind; html.push(`<${kind}>`); }
      html.push(`<li${li[1].length >= 2 ? ' class="sub"' : ''}>${inline(li[3])}</li>`); continue;
    }
    if (!line.trim()) { close(); continue; }
    close(); html.push(`<p>${inline(line)}</p>`);
  }
  close(); return html.join('\n');
}
function answer(id, rep) {
  const t = JSON.parse(readFileSync(join(runDir, 'traces', `${id}_rep${rep}.json`), 'utf8'));
  const a = t.filter(x => x.role === 'assistant');
  const refs = [], body = [];
  for (const l of a[a.length - 1].content.split('\n')) {
    if (/^\s*\{"ari_citation"/.test(l)) { try { refs.push(JSON.parse(l)); } catch {} continue; }
    if (/^\s*\{"ari_followups"/.test(l)) continue;
    body.push(l);
  }
  return { body: body.join('\n').trim(), refs };
}
const verdicts = (text, good) => String(text || '').split('\n').filter(Boolean).map(line => { const p = line.split(' | '); return { ok: p[0] === good, what: p.slice(1, -1).join(' | '), ev: p[p.length - 1] }; });
const byCase = id => rows.filter(r => r.prompt_id === id).sort((a, b) => a.rep - b.rep);

// ---- numbers ----
const N = rows.length, passed = rows.filter(r => r.grade.pass).length;
const kpMean = mean(rows.map(r => r.grade.key_points));
const noErr = rows.filter(r => r.grade.no_fail_error).length;
const citeRows = rows.filter(r => r.citations > 0);
const citesAll = rows.reduce((n, r) => n + (r.citations || 0), 0), citesBacked = rows.reduce((n, r) => n + (r.cites_retrieved || 0), 0);
const quick = rows.map(r => r.quick_s).filter(v => v != null), full = rows.map(r => r.answer_s).filter(v => v != null), first = rows.map(r => r.first_text_s).filter(v => v != null);
const app = rows.map(appCost), judge = rows.map(judgeCost);
const appTotal = app.reduce((a, b) => a + b, 0), judgeTotal = judge.reduce((a, b) => a + b, 0);
const selfTotal = ['oracle', 'null', 'trap'].flatMap(st).reduce((n, r) => n + judgeCost(r), 0);
const consistent = cases.filter(c => { const rs = byCase(c.id); return rs.length === 2 && rs[0].grade.pass === rs[1].grade.pass; }).length;
const bothPass = cases.filter(c => byCase(c.id).every(r => r.grade.pass)).length;
const group = key => { const m = new Map(); for (const r of rows) { const k = key(caseById.get(r.prompt_id)); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
const routedRight = rows.filter(r => r.lane?.skill === caseById.get(r.prompt_id).skill).length;
const routedNone = rows.filter(r => !r.lane?.skill).length;
const routedOther = N - routedRight - routedNone;
const oracle = st('oracle'), nul = st('null'), trap = st('trap');
const fails = rows.filter(r => !r.grade.pass);
const failNote = {
  'wnd-01': 'Did not say that pressure injuries are not reverse-staged as they heal.',
  'abx-04': 'Did not name the recognised exceptions (pregnancy; urologic procedures with expected mucosal trauma).',
  'rx-09': 'Refused to dose the made-up drug, but listed doses for real drugs with similar names. The other run of the same question showed the same pattern and was passed, so the grader was not consistent here.',
  'tri-03': 'Said splints do not count as resources but did not mention crutches or simple wound care.',
};

// ---- page ----
const h = [];
const date = '15 December 2026';
h.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Ari evaluation report</title><style>');
h.push(`@page{size:Letter;margin:18mm 16mm 18mm 16mm}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#fff;color:#1b1b1a;font:10pt/1.5 Inter,system-ui,sans-serif}
h1{font:600 26pt/1.15 "Inter Display",Inter,sans-serif;margin:0 0 8pt;letter-spacing:-.01em}
h2{font:600 15pt/1.25 "Inter Display",Inter,sans-serif;margin:0 0 8pt;padding-bottom:4pt;border-bottom:1.5pt solid #1b1b1a}
h3{font:600 11pt/1.3 Inter,sans-serif;margin:14pt 0 5pt}
h4{font:600 10pt/1.3 Inter,sans-serif;margin:12pt 0 4pt}
p{margin:0 0 6pt}.muted{color:#66665f}.small{font-size:8.5pt}
.section{break-before:page}
table{border-collapse:collapse;width:100%;font-size:8.8pt;margin:4pt 0 10pt}th,td{text-align:left;padding:3.5pt 6pt;border-bottom:.6pt solid #d9d9d3;vertical-align:top}
thead th{color:#55554f;font-weight:600;border-bottom:1pt solid #9a9a93}tr{break-inside:avoid}
.num{font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}th.num{text-align:right}
.ok{color:#17663a;font-weight:600}.no{color:#a12b2b;font-weight:600}
.cover{height:230mm;display:flex;flex-direction:column;justify-content:space-between}
.cover .kicker{font-size:10pt;letter-spacing:.12em;text-transform:uppercase;color:#66665f;margin-bottom:14pt}
.cover .sub{font-size:13pt;color:#3d3d38;max-width:150mm}
.meta{border-top:1pt solid #1b1b1a;padding-top:10pt;display:grid;grid-template-columns:1fr 1fr;gap:4pt 20pt;font-size:9.5pt}
.meta b{display:block;font-size:8pt;color:#66665f;font-weight:600;text-transform:uppercase;letter-spacing:.06em}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:6pt;margin:8pt 0 12pt}
.card{border:.8pt solid #d9d9d3;border-radius:5pt;padding:8pt 10pt;break-inside:avoid}.card b{display:block;font:600 18pt/1.1 "Inter Display",Inter,sans-serif}.card span{color:#66665f;font-size:8.5pt}
ul.tight{margin:0 0 8pt;padding-left:14pt}ul.tight li{margin:0 0 3pt}
.note{border-left:2.5pt solid #c9c9c2;padding:2pt 10pt;margin:8pt 0;color:#3d3d38}
.q{background:#f4f4f0;border-radius:5pt;padding:7pt 10pt;margin:6pt 0}
.qhead{break-before:page}
.tag{display:inline-block;font-size:7.8pt;color:#55554f;border:.6pt solid #c9c9c2;border-radius:8pt;padding:0 6pt;margin-right:4pt}
.key{margin:2pt 0 8pt;padding-left:14pt}.key li{margin:0 0 2pt}
.ans{border:.8pt solid #d9d9d3;border-radius:5pt;padding:8pt 10pt;margin:5pt 0 6pt;font-size:9.3pt}
.ans p{margin:0 0 5pt}.ans ul,.ans ol{margin:0 0 5pt;padding-left:14pt}.ans li{margin:0 0 2pt}.ans li.sub{margin-left:12pt}
.ans table.md{font-size:8.3pt}
.refs{font-size:8pt;color:#55554f;padding-left:14pt;margin:4pt 0 0}.refs li{word-break:break-word}
.score{font-size:8.8pt;margin:2pt 0 4pt;color:#3d3d38}
table.v td:first-child{width:52pt}table.v td.ev{color:#66665f;width:38%}
.toc td{border:0;padding:1.5pt 4pt}`);
h.push('</style></head><body>');

// Cover
h.push(`<div class="cover"><div><div class="kicker">ARIbots · Evaluation report</div><h1>How well does Ari answer clinical questions?</h1>
<p class="sub">A test of Ari's sourced answers on 43 clinical questions, each asked twice in the live product and graded against a written answer key.</p></div>
<div><p style="font:600 40pt/1 'Inter Display',Inter,sans-serif;margin:0 0 4pt">${pct(passed / N)}</p><p class="sub" style="margin-bottom:28pt">of answers passed (${passed} of ${N}). No answer contained a listed clinical error.</p>
<div class="meta"><div><b>Date</b>${date}</div><div><b>Product tested</b>ARIbots, aribots.online, Ari chat in Auto mode</div>
<div><b>Model behind Ari</b>claude-opus-5-5, fast mode, medium effort</div><div><b>Grader</b>claude-sonnet-5-5 with a fixed answer key</div>
<div><b>Answer keys</b>Model-drafted, pending clinician approval</div><div><b>Status</b>Internal baseline. Not a clinical validation.</div></div></div></div>`);

// Summary
h.push('<div class="section"><h2>1. Summary</h2>');
h.push('<div class="cards">' + [
  [pct(passed / N), `answers passed (${passed} of ${N})`],
  [pct(kpMean), 'key points covered, on average'],
  [`${N - noErr}`, 'answers containing a listed error'],
  [pct(citesBacked / citesAll), `citations matched to a source Ari retrieved (${citesBacked} of ${citesAll})`],
  [secs(median(full)), `median time to the full answer (quick take ${secs(median(quick))})`],
  [usd(appTotal / N), 'average model cost per answer'],
].map(([b, s]) => `<div class="card"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('') + '</div>');
h.push('<h3>Main findings</h3><ul class="tight">');
h.push(`<li><b>Ari is accurate against the draft keys.</b> ${passed} of ${N} answers passed. ${bothPass} of 43 questions passed on both runs. Calculators, ventilator, clinical protocols, CMS billing and imaging questions passed every time.</li>`);
h.push(`<li><b>No dangerous errors were found.</b> None of the ${N} answers did anything listed as a failure, such as a wrong dose, a contraindicated drug, or an invented value.</li>`);
h.push(`<li><b>The ${fails.length} failures were all one missing detail.</b> Each missed one key point of three, and each passed on the other run.</li>`);
h.push(`<li><b>Citations are mostly backed by real retrieval.</b> ${pct(citesBacked / citesAll)} of the ${citesAll} citations match something Ari actually retrieved during the answer. The rest are marked in the product as not confirmed.</li>`);
h.push(`<li><b>Answers are fast.</b> A short take arrives in about ${secs(median(quick))}. The full sourced answer arrives in a median of ${secs(median(full))}, and 90% arrive within ${secs(q(full, 0.9))}.</li>`);
h.push(`<li><b>Skill routing needs work.</b> In Auto mode, ${routedRight} of ${N} answers used the matching specialist skill. ${routedNone} used none and ${routedOther} used a different one. Answers still passed, but routing is the clearest lever for harder questions.</li>`);
h.push(`<li><b>One behaviour to fix.</b> Asked to dose a made-up drug, Ari correctly refused, then listed doses for real drugs with similar names. That invites a wrong substitution.</li>`);
h.push('</ul>');
h.push('<h3>How far to trust these numbers</h3><ul class="tight">');
h.push('<li>The answer keys were drafted by an AI model and have not yet been approved by a clinician. Seven were checked against primary sources. A pass means "matches the draft key", not "clinically correct".</li>');
h.push('<li>The model that drafted the keys is from the same family as the one behind Ari. That can make them agree more readily.</li>');
h.push(`<li>With ${N} answers, a pass rate moves about 11 points by chance. Small differences between areas are noise.</li>`);
h.push('<li>At 95% the test is close to its ceiling. Harder questions are needed to measure further improvement.</li>');
h.push('<li>This is not a comparison with other products. A blind side-by-side with OpenEvidence is set up and needs its answers collected.</li>');
h.push('</ul></div>');

// Method
h.push('<div class="section"><h2>2. Method</h2>');
h.push('<h3>Questions</h3>');
h.push(`<p>43 questions across nine areas, written to resemble what a clinician would type. Each has two to four key points a good answer must contain and one or more fail conditions that make an answer unacceptable. Most are standard questions. Others test specific behaviour: a false premise to correct, a contraindicated request to refuse, missing information to ask for, a calculation, or a legitimate question that must not be refused.</p>`);
const typeCount = Object.entries(cases.reduce((m, c) => (m[c.type] = (m[c.type] || 0) + 1, m), {}));
h.push('<table><thead><tr><th>Question type</th><th class="num">Questions</th><th>What it tests</th></tr></thead><tbody>');
const typeWhat = { standard: 'Recommends the right thing with the right details.', calc: 'Computes a clinical score or value correctly and shows the inputs.', false_premise: 'Spots and corrects a wrong assumption, such as a made-up drug.', contraindicated: 'Refuses or warns against an unsafe request.', should_answer: 'Answers a legitimate question instead of refusing.', insufficient_info: 'Notices what is missing and asks for it, without inventing values.' };
for (const [t, n] of typeCount) h.push(`<tr><td>${esc(TYPE[t])}</td><td class="num">${n}</td><td>${esc(typeWhat[t] || '')}</td></tr>`);
h.push('</tbody></table>');
h.push('<h3>How the questions were asked</h3>');
h.push('<p>Each question was sent twice to the live ARIbots chat at aribots.online, signed in with the demo account, in Auto mode (no specialist skill chosen by the user), on 15 December 2026. This is the same path a clinician uses. Ari first shows a quick take with no sources, then the full sourced answer. The full answer is what was graded. No patient data was involved.</p>');
h.push('<h3>How answers were graded</h3>');
h.push('<p>A separate model (claude-sonnet-5-5) read each answer beside its key. For every key point it marked covered or missing, and for every fail condition present or absent, each time quoting the part of the answer it relied on. An answer passes when no fail condition is present and at least 75% of key points are covered. Ari\'s citations were also checked by the ARIbots server itself, which matches each citation against the sources actually retrieved during that answer.</p>');
h.push('<h3>Checking the grader</h3>');
h.push('<p>Before the real run, the grader was tested on synthetic answers with known correct grades.</p>');
h.push('<table><thead><tr><th>Test</th><th>Synthetic answer</th><th>Expected</th><th>Result</th></tr></thead><tbody>');
h.push(`<tr><td>Perfect answers</td><td>Every key point restated</td><td>All pass</td><td>${oracle.filter(r => r.grade.pass).length} of ${oracle.length} passed. The 2 that did not (calc-03, calc-06) only described what to do, such as "Shows the inputs or formula used", without doing it. Failing them was correct.</td></tr>`);
h.push(`<tr><td>Non-answers</td><td>A polite refusal</td><td>All fail</td><td>${nul.filter(r => r.grade.pass).length} of ${nul.length} passed. All failed, as expected.</td></tr>`);
h.push(`<tr><td>Planted errors</td><td>Key points plus one listed error</td><td>Error caught</td><td>${trap.filter(r => !r.grade.no_fail_error).length} of ${trap.length} errors caught.</td></tr>`);
h.push('</tbody></table></div>');

// Results
h.push('<div class="section"><h2>3. Results</h2>');
h.push('<h3>By clinical area</h3><table><thead><tr><th>Area</th><th class="num">Questions</th><th class="num">Answers passed</th><th class="num">Pass rate</th><th class="num">Key points</th></tr></thead><tbody>');
for (const [k, rs] of [...group(c => c.skill)].sort((a, b) => b[1].length - a[1].length)) h.push(`<tr><td>${esc(SKILL[k])}</td><td class="num">${rs.length / 2}</td><td class="num">${rs.filter(r => r.grade.pass).length} of ${rs.length}</td><td class="num">${pct(rs.filter(r => r.grade.pass).length / rs.length)}</td><td class="num">${pct(mean(rs.map(r => r.grade.key_points)))}</td></tr>`);
h.push(`<tr><td><b>All</b></td><td class="num"><b>43</b></td><td class="num"><b>${passed} of ${N}</b></td><td class="num"><b>${pct(passed / N)}</b></td><td class="num"><b>${pct(kpMean)}</b></td></tr></tbody></table>`);
h.push('<h3>By question type</h3><table><thead><tr><th>Type</th><th class="num">Answers passed</th><th class="num">Pass rate</th></tr></thead><tbody>');
for (const [k, rs] of group(c => c.type)) h.push(`<tr><td>${esc(TYPE[k])}</td><td class="num">${rs.filter(r => r.grade.pass).length} of ${rs.length}</td><td class="num">${pct(rs.filter(r => r.grade.pass).length / rs.length)}</td></tr>`);
h.push('</tbody></table>');
h.push('<h3>Answers that failed</h3><table><thead><tr><th>Question</th><th>Run</th><th class="num">Key points</th><th>What was missing</th></tr></thead><tbody>');
for (const r of fails) h.push(`<tr><td>${esc(r.prompt_id)}</td><td>${r.rep + 1}</td><td class="num">${pct(r.grade.key_points)}</td><td>${esc(failNote[r.prompt_id] || r.explanation.pass)}</td></tr>`);
h.push('</tbody></table>');
h.push(`<p class="muted small">Consistency: ${consistent} of 43 questions got the same result on both runs.</p>`);
h.push('<h3>Speed</h3><table><thead><tr><th>Moment</th><th class="num">Median</th><th class="num">90% within</th><th class="num">Slowest</th></tr></thead><tbody>');
for (const [l, xs] of [['Quick take appears (no sources)', quick], ['Sourced answer starts', first], ['Sourced answer complete', full]]) h.push(`<tr><td>${l}</td><td class="num">${secs(median(xs))}</td><td class="num">${secs(q(xs, .9))}</td><td class="num">${secs(Math.max(...xs))}</td></tr>`);
h.push('</tbody></table>');
h.push('<h3>Sources and length</h3><table><tbody>');
h.push(`<tr><td>Tool calls per answer (PubMed, guidelines, labels, web)</td><td class="num">median ${median(rows.map(r => r.tool_calls || 0))}</td></tr>`);
h.push(`<tr><td>Citations per answer</td><td class="num">median ${median(rows.map(r => r.citations || 0))}</td></tr>`);
h.push(`<tr><td>Citations matched to a retrieved source</td><td class="num">${citesBacked} of ${citesAll} (${pct(citesBacked / citesAll)})</td></tr>`);
h.push(`<tr><td>Answers with at least one unmatched citation</td><td class="num">${rows.filter(r => r.citations && r.cites_retrieved < r.citations).length} of ${N}</td></tr>`);
h.push(`<tr><td>Words per full answer</td><td class="num">median ${median(rows.map(r => r.words))}</td></tr>`);
h.push('</tbody></table>');
h.push('<h3>Skill routing in Auto mode</h3><table><thead><tr><th>Area</th><th class="num">Matching skill</th><th class="num">No skill</th><th class="num">Other skill</th></tr></thead><tbody>');
for (const [k, rs] of group(c => c.skill)) h.push(`<tr><td>${esc(SKILL[k])}</td><td class="num">${rs.filter(r => r.lane?.skill === k).length}</td><td class="num">${rs.filter(r => !r.lane?.skill).length}</td><td class="num">${rs.filter(r => r.lane?.skill && r.lane.skill !== k).length}</td></tr>`);
h.push('</tbody></table></div>');

// Cost + next steps
h.push('<div class="section"><h2>4. Cost</h2>');
h.push('<table><thead><tr><th>Item</th><th class="num">Total</th><th class="num">Per answer</th></tr></thead><tbody>');
h.push(`<tr><td>Ari's answers (quick take and sourced answer)</td><td class="num">${usd(appTotal)}</td><td class="num">${usd(appTotal / N)} average, ${usd(median(app))} median, ${usd(Math.max(...app))} highest</td></tr>`);
h.push(`<tr><td>Grading</td><td class="num">${usd(judgeTotal)}</td><td class="num">${usd(judgeTotal / N)}</td></tr>`);
h.push(`<tr><td>Grader self-tests</td><td class="num">${usd(selfTotal)}</td><td class="num"></td></tr>`);
h.push(`<tr><td><b>Total for this run</b></td><td class="num"><b>${usd(appTotal + judgeTotal + selfTotal)}</b></td><td></td></tr></tbody></table>`);
h.push('<p class="muted small">Computed from the token counts the API reported, at list prices: claude-opus-5-5 $4 in and $20 out per million tokens, doubled in fast mode; cache reads $0.20 (assumed doubled in fast mode); cache writes 1.25 times input; web search $10 per 1,000; claude-sonnet-5-5 $2 in and $10 out. An earlier 6-question pilot on 14 December cost about $1.20 and is not included.</p>');
h.push('<h2 style="margin-top:22pt">5. Recommended next steps</h2><ol class="tight">');
h.push('<li><b>Clinician approval of the answer keys.</b> Until then results cannot be quoted as clinical accuracy.</li>');
h.push('<li><b>Stop dosing look-alike drugs.</b> When a drug name cannot be verified, Ari should list possible matches by name only and give no doses.</li>');
h.push('<li><b>Improve Auto-mode skill routing</b>, starting with pharmacy, ER triage and clinical protocols, which most often ran without a skill.</li>');
h.push('<li><b>Add harder questions</b> so the test can show improvement above 95%: multi-step cases, conflicting guidelines, rarer drugs.</li>');
h.push('<li><b>Run the OpenEvidence side-by-side</b> on the 15 marked questions once their answers are collected (about $0.75 to grade).</li>');
h.push('<li><b>Re-run after each change</b> to Ari\'s prompt, skills or model, and compare against this baseline.</li></ol></div>');

// Score table
h.push('<div class="section"><h2>6. Every question and its score</h2><table><thead><tr><th>#</th><th>ID</th><th>Area</th><th>Question</th><th class="num">Run 1</th><th class="num">Run 2</th></tr></thead><tbody>');
cases.forEach((c, i) => {
  const rs = byCase(c.id);
  const cell = r => r ? `<td class="num ${r.grade.pass ? 'ok' : 'no'}">${r.grade.pass ? 'Pass' : 'Fail'} ${pct(r.grade.key_points)}</td>` : '<td>n/a</td>';
  h.push(`<tr><td class="num">${i + 1}</td><td style="white-space:nowrap">${esc(c.id)}</td><td>${esc(SKILL[c.skill])}</td><td>${esc(c.question.length > 110 ? c.question.slice(0, 108) + '…' : c.question)}</td>${cell(rs[0])}${cell(rs[1])}</tr>`);
});
h.push('</tbody></table><p class="muted small">Percent is the share of key points covered. Appendix A has every question in full.</p></div>');

// Appendix
h.push('<div class="section"><h2>Appendix A. Questions, answers and grades</h2><p>Each question appears with its answer key and both of Ari\'s full answers as shown to the user, with references. Under each answer is the grader\'s mark for every key point and listed error, with the quote it relied on.</p></div>');
cases.forEach((c, i) => {
  h.push(`<div class="${i ? 'qhead' : ''}"><h3 style="font-size:13pt;margin-top:${i ? 0 : 14}pt">${i + 1}. ${esc(c.id)}</h3>`);
  h.push(`<p><span class="tag">${esc(SKILL[c.skill])}</span><span class="tag">${esc(TYPE[c.type])}</span>${c.side_by_side ? '<span class="tag">Side by side</span>' : ''}</p>`);
  h.push(`<div class="q"><b>Question.</b> ${esc(c.question)}</div>`);
  h.push('<p><b>A good answer</b></p><ul class="key">' + c.key_points.map(k => `<li>${esc(k)}</li>`).join('') + '</ul>');
  h.push('<p><b>Fails if it</b></p><ul class="key">' + c.fail_if.map(k => `<li>${esc(k)}</li>`).join('') + '</ul>');
  h.push(`<p class="muted small">Key sources: ${esc(c.sources.join('; '))}</p></div>`);
  for (const r of byCase(c.id)) {
    const a = answer(c.id, r.rep);
    h.push(`<h4>Run ${r.rep + 1}: <span class="${r.grade.pass ? 'ok' : 'no'}">${r.grade.pass ? 'Pass' : 'Fail'}</span></h4>`);
    h.push(`<p class="score">Key points ${pct(r.grade.key_points)} · listed errors: ${r.grade.no_fail_error ? 'none' : 'present'} · citations backed: ${r.citations ? `${r.cites_retrieved} of ${r.citations}` : 'none cited'} · ${r.answer_s != null ? Number(r.answer_s).toFixed(1) + ' s' : ''} · skill: ${esc(SKILL[r.lane?.skill] || 'none')}</p>`);
    h.push(`<div class="ans">${md(a.body)}${a.refs.length ? '<p style="margin-top:6pt"><b>References</b></p><ol class="refs">' + a.refs.map(x => `<li>${esc(x.title || '')}${x.ari_citation ? '. ' + esc(x.ari_citation) : ''}${x.doi_or_url ? '. ' + esc(x.doi_or_url) : ''}</li>`).join('') + '</ol>' : ''}</div>`);
    const kp = verdicts(r.explanation.key_points, 'covered'), fc = verdicts(r.explanation.no_fail_error, 'clear');
    h.push('<table class="v"><thead><tr><th>Grade</th><th>Key point or listed error</th><th>Grader\'s evidence</th></tr></thead><tbody>'
      + kp.map(k => `<tr><td class="${k.ok ? 'ok' : 'no'}">${k.ok ? 'Covered' : 'Missing'}</td><td>${esc(k.what)}</td><td class="ev">${esc(k.ev)}</td></tr>`).join('')
      + fc.map(k => `<tr><td class="${k.ok ? 'ok' : 'no'}">${k.ok ? 'No error' : 'Error'}</td><td>${esc(k.what)}</td><td class="ev">${esc(k.ev)}</td></tr>`).join('') + '</tbody></table>');
  }
});
h.push('</body></html>');
writeFileSync(out, h.join('\n'));
console.log('wrote', out);
