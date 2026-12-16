// Usage: node build-before-after.mjs cases.json <before run dir> <after run dir> out.html
// Before-and-after report for two runs graded against the same answer key: scores,
// speed, cost and skill routing, overall and per question. Static and print-ready.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [casesPath, beforeDir, afterDir, out] = process.argv.slice(2);
const cases = JSON.parse(readFileSync(casesPath, 'utf8')).cases;
const read = d => readFileSync(join(d, 'results.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const A = read(beforeDir), B = read(afterDir);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
const med = xs => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const pq = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const pct = v => v == null ? 'n/a' : Math.round(v * 100) + '%';
const f1 = v => v == null ? 'n/a' : v.toFixed(1);
const PRICES = { 'claude-opus-5-5': [4, 20, 0.2, 2], 'claude-sonnet-5-5': [2, 10, 0.1, 1] };
const dollars = (m, u, sp) => { const k = Object.keys(PRICES).find(x => String(m || '').startsWith(x)); if (!k || !u) return 0; const [i, o, r, f] = PRICES[k]; const x = sp === 'fast' ? f : 1; return x * ((u.input_tokens || 0) * i + (u.output_tokens || 0) * o + (u.cache_read_input_tokens || 0) * r + (u.cache_creation_input_tokens || 0) * i * 1.25) / 1e6; };
const app = r => dollars(r.model, r.usage, r.lane?.speed) + (r.lane?.web_searches || 0) * 0.01 + (r.quick_usage ? dollars(r.quick_model, r.quick_usage, r.lane?.speed) : 0);
const skillOf = new Map(cases.map(c => [c.id, c.skill]));
const SKILL = { antibiotic_stewardship: 'Antibiotic stewardship', pharmacy: 'Pharmacy', ventilator: 'Ventilator', calculators: 'Calculators', clinical_protocols: 'Clinical protocols', er_triage: 'ER triage', cms_billing: 'CMS billing', rad_onc_imaging: 'Radiology and oncology imaging', wound_skin: 'Wound and skin' };
const m = rs => ({
  n: rs.length, pass: rs.filter(r => r.grade.pass).length, kp: mean(rs.map(r => r.grade.key_points)),
  noerr: rs.filter(r => r.grade.no_fail_error).length,
  cites: rs.reduce((n, r) => n + (r.cites_retrieved || 0), 0) / Math.max(1, rs.reduce((n, r) => n + (r.citations || 0), 0)),
  quick: med(rs.map(r => r.quick_s).filter(v => v != null)), start: med(rs.map(r => r.first_text_s).filter(v => v != null)),
  done: med(rs.map(r => r.answer_s)), p90: pq(rs.map(r => r.answer_s), 0.9), max: Math.max(...rs.map(r => r.answer_s)),
  cost: mean(rs.map(app)), routed: rs.filter(r => r.lane?.skill === skillOf.get(r.prompt_id)).length,
  words: med(rs.map(r => r.words)), tools: med(rs.map(r => r.tool_calls || 0)),
});
const a = m(A), b = m(B);
const delta = (x, y, fmt, better) => { const d = y - x; const good = better === 'higher' ? d > 0 : d < 0; const cls = Math.abs(d) < 1e-9 ? '' : good ? 'ok' : 'no'; return `<td class="num ${cls}">${d > 0 ? '+' : d < 0 ? '−' : ''}${fmt(Math.abs(d))}</td>`; };
const h = [];
h.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Ari before and after</title><style>');
h.push(`@page{size:Letter;margin:16mm 15mm 18mm 15mm}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#fff;color:#191919;font:9.8pt/1.5 Inter,system-ui,sans-serif}
h1{font:600 24pt/1.15 "Inter Display",Inter,sans-serif;margin:0 0 6pt}h2{font:600 14pt/1.25 "Inter Display",Inter,sans-serif;margin:16pt 0 6pt;padding-bottom:3pt;border-bottom:1.5pt solid #191919}
p{margin:0 0 6pt}.muted{color:#666}.small{font-size:8.4pt}.page{break-before:page}
table{border-collapse:collapse;width:100%;font-size:8.8pt;margin:4pt 0 8pt}th,td{text-align:left;padding:3.5pt 6pt;border-bottom:.6pt solid #ddd;vertical-align:top}thead th{color:#555;font-weight:600;border-bottom:1pt solid #999}tr{break-inside:avoid}
.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}th.num{text-align:right}.ok{color:#17663a;font-weight:600}.no{color:#a12b2b;font-weight:600}
.note{border-left:2.5pt solid #c9c9c2;padding:2pt 10pt;margin:8pt 0;color:#3d3d38}ul{margin:0 0 8pt;padding-left:14pt}li{margin:0 0 3pt}`);
h.push('</style></head><body>');
h.push('<h1>Ari before and after the guideline alignment</h1>');
h.push(`<p class="muted">Before: the 15 December baseline answers (${a.n}). After: the improved Ari on 16 December (${b.n}). Both graded by claude-sonnet-5-5 against the same revised answer key. Same 43 questions, each asked twice in the live product in Auto mode.</p>`);
h.push('<h2>What changed in Ari</h2><ul>');
h.push('<li><b>Skill routing.</b> Questions now reach the matching specialist skill far more often: named scores, ESI, DKA, RSI, imaging terms, doses with units, drug-name stems and billing codes all count.</li>');
h.push('<li><b>Never dose an unverified drug.</b> If a drug name cannot be confirmed, Ari says so and gives no dose. Look-alike drugs are named without doses until the clinician confirms.</li>');
h.push('<li><b>Name the exceptions.</b> Ari states recognised exceptions and cutoffs, and which side the patient is on.</li>');
h.push('<li><b>Newest guideline first.</b> Each skill lists recent guideline editions to check for, such as Surviving Sepsis 2026, the 2026 AHA/ASA stroke guideline and the 2026 S. aureus bacteremia consensus. Ari names the edition it used.</li></ul>');
h.push('<h2>Results</h2><table><thead><tr><th>Measure</th><th class="num">Before</th><th class="num">After</th><th class="num">Change</th></tr></thead><tbody>');
const row = (l, x, y, fmt, better, show = fmt) => h.push(`<tr><td>${l}</td><td class="num">${show(x)}</td><td class="num">${show(y)}</td>${delta(x, y, fmt, better)}</tr>`);
row('Answers passed', a.pass / a.n, b.pass / b.n, v => Math.round(v * 100) + ' pts', 'higher', v => `${pct(v)}`);
h.push(`<tr><td class="small muted" colspan="4">Before ${a.pass} of ${a.n}, after ${b.pass} of ${b.n}</td></tr>`);
row('Key points covered', a.kp, b.kp, v => (v * 100).toFixed(1) + ' pts', 'higher', pct);
row('Answers with a listed error', a.n - a.noerr, b.n - b.noerr, v => String(v), 'lower', String);
row('Citations matched to a retrieved source', a.cites, b.cites, v => (v * 100).toFixed(1) + ' pts', 'higher', pct);
row('Routed to the matching skill', a.routed / a.n, b.routed / b.n, v => Math.round(v * 100) + ' pts', 'higher', v => pct(v));
row('Quick take on screen, median', a.quick, b.quick, v => f1(v) + ' s', 'lower', v => f1(v) + ' s');
row('Sourced answer starts, median', a.start, b.start, v => f1(v) + ' s', 'lower', v => f1(v) + ' s');
row('Sourced answer complete, median', a.done, b.done, v => f1(v) + ' s', 'lower', v => f1(v) + ' s');
row('Sourced answer complete, 90% within', a.p90, b.p90, v => f1(v) + ' s', 'lower', v => f1(v) + ' s');
row('Slowest answer', a.max, b.max, v => f1(v) + ' s', 'lower', v => f1(v) + ' s');
row('Tool calls per answer, median', a.tools, b.tools, v => f1(v), 'lower', v => f1(v));
row('Words per answer, median', a.words, b.words, v => String(Math.round(v)), 'lower', v => String(Math.round(v)));
row('Model cost per answer, average', a.cost, b.cost, v => '$' + v.toFixed(3), 'lower', v => '$' + v.toFixed(3));
h.push('</tbody></table>');
h.push('<p class="note small">With 86 answers each, a pass rate moves about 11 points by chance, so a difference of a few answers is within noise. The guideline pointers were taken from the same topics as these questions, so part of any gain reflects teaching to the test; the routing change was also checked on 32 new questions never used for tuning (14 of 32 routed correctly before, 23 after). Answer keys are source-checked but not yet clinician-approved.</p>');
// Why speed changed: searches made, and slowdown split by whether routing changed.
const tools = (dir, r) => { try { return JSON.parse(readFileSync(join(dir, 'traces', `${r.prompt_id}_rep${r.rep}.json`), 'utf8')).filter(t => t.role === 'tool_call').map(t => t.name || ''); } catch { return []; } };
const countBy = (dir, rs, re) => rs.reduce((n, r) => n + tools(dir, r).filter(t => re.test(t)).length, 0);
const pair = B.map(y => [A.find(x => x.prompt_id === y.prompt_id && x.rep === y.rep), y]).filter(([x]) => x);
const changed = pair.filter(([x, y]) => (x.lane?.skill || null) !== (y.lane?.skill || null)).map(([x, y]) => y.answer_s - x.answer_s);
const same = pair.filter(([x, y]) => (x.lane?.skill || null) === (y.lane?.skill || null)).map(([x, y]) => y.answer_s - x.answer_s);
const iters = rs => med(rs.map(r => r.lane?.iterations).filter(v => v != null));
h.push('<h2 class="page" style="margin-top:0">Why answers got slower</h2><table><thead><tr><th>Measure</th><th class="num">Before</th><th class="num">After</th></tr></thead><tbody>');
h.push(`<tr><td>Guideline searches, all answers</td><td class="num">${countBy(beforeDir, A, /guidelines/)}</td><td class="num">${countBy(afterDir, B, /guidelines/)}</td></tr>`);
h.push(`<tr><td>PubMed calls, all answers</td><td class="num">${countBy(beforeDir, A, /pubmed/)}</td><td class="num">${countBy(afterDir, B, /pubmed/)}</td></tr>`);
h.push(`<tr><td>Other databases (drug, Medicare, trials), all answers</td><td class="num">${countBy(beforeDir, A, /chembl|cms-coverage|clinical-trials|npi/)}</td><td class="num">${countBy(afterDir, B, /chembl|cms-coverage|clinical-trials|npi/)}</td></tr>`);
h.push(`<tr><td>Model passes per answer, median</td><td class="num">${iters(A) ?? 'not recorded'}</td><td class="num">${iters(B) ?? 'not recorded'}</td></tr>`);
h.push('</tbody></table>');
h.push(`<p>Answers whose skill changed (${changed.length}) slowed by a median ${f1(med(changed))} s; answers that kept the same skill (${same.length}) slowed by ${f1(med(same))} s. Both causes add time: reaching a specialist skill attaches more sources to search, and the instruction to look for the newest guideline edition leads to extra searches. Each extra search costs a few seconds.</p>`);
h.push('<h2 style="margin-top:14pt">By clinical area</h2><table><thead><tr><th>Area</th><th class="num">Passed before</th><th class="num">Passed after</th><th class="num">Complete before</th><th class="num">Complete after</th></tr></thead><tbody>');
for (const s of Object.keys(SKILL)) { const x = A.filter(r => skillOf.get(r.prompt_id) === s), y = B.filter(r => skillOf.get(r.prompt_id) === s); if (!x.length) continue; h.push(`<tr><td>${SKILL[s]}</td><td class="num">${x.filter(r => r.grade.pass).length} of ${x.length}</td><td class="num">${y.filter(r => r.grade.pass).length} of ${y.length}</td><td class="num">${f1(med(x.map(r => r.answer_s)))} s</td><td class="num">${f1(med(y.map(r => r.answer_s)))} s</td></tr>`); }
h.push('</tbody></table>');
h.push('<h2 class="page" style="margin-top:0">Every question</h2><table><thead><tr><th>Question</th><th class="num">Before: runs passed</th><th class="num">After: runs passed</th><th class="num">Key points before</th><th class="num">Key points after</th><th class="num">Complete before</th><th class="num">Complete after</th><th>Skill after</th></tr></thead><tbody>');
for (const c of cases) {
  const x = A.filter(r => r.prompt_id === c.id), y = B.filter(r => r.prompt_id === c.id);
  const px = x.filter(r => r.grade.pass).length, py = y.filter(r => r.grade.pass).length;
  const cls = py > px ? 'ok' : py < px ? 'no' : '';
  h.push(`<tr><td>${esc(c.id)}</td><td class="num">${px} of ${x.length}</td><td class="num ${cls}">${py} of ${y.length}</td><td class="num">${pct(mean(x.map(r => r.grade.key_points)))}</td><td class="num">${pct(mean(y.map(r => r.grade.key_points)))}</td><td class="num">${f1(mean(x.map(r => r.answer_s)))} s</td><td class="num">${f1(mean(y.map(r => r.answer_s)))} s</td><td class="small">${esc(SKILL[y[0]?.lane?.skill] || 'none')}</td></tr>`);
}
h.push('</tbody></table><p class="small muted">Complete = average of the two runs, in seconds from sending the question.</p>');
const lost = B.filter(r => !r.grade.pass);
if (lost.length) { h.push('<h2>Answers that failed after the change</h2><table><thead><tr><th>Question</th><th>Run</th><th>Why</th></tr></thead><tbody>'); for (const r of lost) h.push(`<tr><td>${esc(r.prompt_id)}</td><td>${r.rep + 1}</td><td>${esc(r.explanation.pass)} ${esc(String(r.explanation.key_points || '').split('\n').filter(l => l.startsWith('MISSING')).map(l => l.split(' | ')[1]).join('; '))}</td></tr>`); h.push('</tbody></table>'); }
h.push('</body></html>');
writeFileSync(out, h.join('\n'));
console.log('wrote', out, JSON.stringify({ before: a, after: b }));
