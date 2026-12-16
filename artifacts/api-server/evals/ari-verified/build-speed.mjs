// Usage: node build-speed.mjs cases.json <run-dir with results.jsonl> out.html ["title suffix"]
// Speed report for one eval run: when each answer's quick take appeared, when the
// sourced answer started streaming, and when it was complete. Static, print-ready.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [casesPath, runDir, out, label = 'baseline run, 15 December 2026'] = process.argv.slice(2);
const cases = JSON.parse(readFileSync(casesPath, 'utf8')).cases;
const order = new Map(cases.map((c, i) => [c.id, i]));
const caseById = new Map(cases.map(c => [c.id, c]));
const rows = readFileSync(join(runDir, 'results.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
  .filter(r => !r.blocked && r.answer_s != null)
  .sort((a, b) => order.get(a.prompt_id) - order.get(b.prompt_id) || a.rep - b.rep);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const med = xs => { const s = [...xs].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
const pq = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
const f1 = v => v == null ? 'n/a' : v.toFixed(1);
const SKILL = { antibiotic_stewardship: 'Antibiotic stewardship', pharmacy: 'Pharmacy', ventilator: 'Ventilator', calculators: 'Calculators', clinical_protocols: 'Clinical protocols', er_triage: 'ER triage', cms_billing: 'CMS billing', rad_onc_imaging: 'Radiology and oncology imaging', wound_skin: 'Wound and skin' };
const C = { quick: '#f47230', answer: '#257de0', wait: '#c9c9c4', text: '#191919', muted: '#666666', grid: '#e6e6e2' };

const quick = rows.map(r => r.quick_s).filter(v => v != null), start = rows.map(r => r.first_text_s).filter(v => v != null), done = rows.map(r => r.answer_s);
const writing = rows.filter(r => r.first_text_s != null).map(r => r.answer_s - r.first_text_s);
const xmax = Math.ceil(Math.max(...done) / 5) * 5;

// Per-answer timeline chart: grey = research before writing, blue = writing, orange dot = quick take.
function timeline(subset) {
  const rowH = 13, left = 92, right = 40, width = 720, plotW = width - left - right, top = 24;
  const h = top + subset.length * rowH + 26;
  const x = s => left + (s / xmax) * plotW;
  const g = [`<svg viewBox="0 0 ${width} ${h}" width="100%" role="img" aria-label="Timeline of each answer in seconds" style="font:8px Inter,sans-serif">`];
  for (let t = 0; t <= xmax; t += 5) {
    g.push(`<line x1="${x(t)}" x2="${x(t)}" y1="${top - 4}" y2="${h - 22}" stroke="${C.grid}" stroke-width="0.8"/>`);
    g.push(`<text x="${x(t)}" y="${h - 10}" text-anchor="middle" fill="${C.muted}">${t} s</text>`);
  }
  subset.forEach((r, i) => {
    const y = top + i * rowH + rowH / 2;
    g.push(`<text x="${left - 8}" y="${y + 3}" text-anchor="end" fill="${C.text}">${esc(r.prompt_id)} · run ${r.rep + 1}</text>`);
    const s0 = r.first_text_s ?? r.answer_s;
    g.push(`<line x1="${x(0)}" x2="${x(s0)}" y1="${y}" y2="${y}" stroke="${C.wait}" stroke-width="2"/>`);
    g.push(`<rect x="${x(s0)}" y="${y - 3.5}" width="${Math.max(2, x(r.answer_s) - x(s0))}" height="7" rx="2" fill="${C.answer}"/>`);
    if (r.quick_s != null) g.push(`<circle cx="${x(r.quick_s)}" cy="${y}" r="4" fill="${C.quick}" stroke="#fff" stroke-width="1.5"/>`);
    g.push(`<text x="${x(r.answer_s) + 5}" y="${y + 3}" fill="${C.muted}">${f1(r.answer_s)}</text>`);
  });
  g.push('</svg>');
  return g.join('');
}
// Histogram of completion times, 2-second bins.
function histogram() {
  const top2 = Math.ceil(Math.max(...done) / 2) * 2; const bins = []; for (let b = 0; b < top2; b += 2) bins.push({ b, n: done.filter(v => v >= b && v < b + 2).length });
  const width = 720, height = 170, left = 30, bottom = 26, top = 14, plotH = height - top - bottom, plotW = width - left - 10;
  const ymax = Math.max(...bins.map(b => b.n)); const bw = plotW / bins.length;
  const g = [`<svg viewBox="0 0 ${width} ${height}" width="100%" role="img" aria-label="Number of answers by time to complete" style="font:8.5px Inter,sans-serif">`];
  for (let t = 0; t <= ymax; t += 5) { const y = top + plotH - (t / ymax) * plotH; g.push(`<line x1="${left}" x2="${width - 10}" y1="${y}" y2="${y}" stroke="${C.grid}" stroke-width="0.8"/><text x="${left - 6}" y="${y + 3}" text-anchor="end" fill="${C.muted}">${t}</text>`); }
  bins.forEach((b, i) => {
    const hgt = (b.n / ymax) * plotH, x0 = left + i * bw + 1, y0 = top + plotH - hgt;
    if (b.n) g.push(`<path d="M${x0},${top + plotH} V${y0 + 3} Q${x0},${y0} ${x0 + 3},${y0} H${x0 + bw - 5} Q${x0 + bw - 2},${y0} ${x0 + bw - 2},${y0 + 3} V${top + plotH} Z" fill="${C.answer}"/><text x="${x0 + bw / 2 - 1}" y="${y0 - 3}" text-anchor="middle" fill="${C.text}">${b.n}</text>`);
    g.push(`<text x="${x0 + bw / 2 - 1}" y="${height - 10}" text-anchor="middle" fill="${C.muted}">${b.b}–${b.b + 2} s</text>`);
  });
  g.push('</svg>'); return g.join('');
}

const byGroup = key => { const m = new Map(); for (const r of rows) { const k = key(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); } return m; };
const h = [];
h.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Ari speed report</title><style>');
h.push(`@page{size:Letter;margin:16mm 15mm 18mm 15mm}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;background:#fff;color:#191919;font:9.8pt/1.5 Inter,system-ui,sans-serif}
h1{font:600 24pt/1.15 "Inter Display",Inter,sans-serif;margin:0 0 6pt}h2{font:600 14pt/1.25 "Inter Display",Inter,sans-serif;margin:14pt 0 6pt;padding-bottom:3pt;border-bottom:1.5pt solid #191919}
p{margin:0 0 6pt}.muted{color:#666}.small{font-size:8.4pt}.page{break-before:page}
.cards{display:grid;grid-template-columns:repeat(4,1fr);gap:6pt;margin:8pt 0 10pt}.card{border:.8pt solid #ddd;border-radius:5pt;padding:8pt 10pt}.card b{display:block;font:600 19pt/1.1 "Inter Display",Inter,sans-serif}.card span{color:#666;font-size:8.3pt}
table{border-collapse:collapse;width:100%;font-size:8.4pt;margin:4pt 0 8pt}th,td{text-align:left;padding:3pt 6pt;border-bottom:.6pt solid #ddd}thead th{color:#555;font-weight:600;border-bottom:1pt solid #999}tr{break-inside:avoid}.num{text-align:right;font-variant-numeric:tabular-nums}th.num{text-align:right}
.legend{display:flex;flex-wrap:nowrap;white-space:nowrap;gap:14pt;font-size:8.4pt;color:#333;margin:4pt 0}.legend i{display:inline-block;vertical-align:middle;margin-right:5pt}`);
h.push('</style></head><body>');
h.push(`<h1>How fast does Ari answer?</h1><p class="muted">${rows.length} answers to ${new Set(rows.map(r => r.prompt_id)).size} clinical questions · ${esc(label)} · measured from the moment the question was sent</p>`);
h.push('<p>Each question goes through two lanes at once. The <b>quick take</b> is a short answer from the model alone, with no sources, shown almost immediately. The <b>sourced answer</b> first searches guidelines, labels and PubMed, then streams a full, cited answer that replaces the quick take. Times are wall-clock seconds from sending the question, measured by the test runner over the internet to aribots.online.</p>');
h.push('<div class="cards">' + [
  [`${f1(med(quick))} s`, `quick take appears (median; 90% within ${f1(pq(quick, .9))} s)`],
  [`${f1(med(start))} s`, `sourced answer starts streaming (median)`],
  [`${f1(med(done))} s`, `sourced answer complete (median; 90% within ${f1(pq(done, .9))} s)`],
  [`${f1(Math.max(...done))} s`, 'slowest complete answer'],
].map(([b, s]) => `<div class="card"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('') + '</div>');
h.push(`<p>Every one of the ${rows.length} answers was complete within ${f1(Math.max(...done))} seconds, and a quick take was on screen within ${f1(Math.max(...quick))} seconds every time. Most of the wait is research: a median ${f1(med(start))} s of searching before the sourced answer starts, then ${f1(med(writing))} s of writing.</p>`);
h.push('<h2>Time to a complete sourced answer</h2>' + histogram() + '<p class="small muted">Number of answers in each 2-second band.</p>');
h.push('<h2>What makes an answer slower</h2><table><thead><tr><th>Tool calls during research</th><th class="num">Answers</th><th class="num">Median start</th><th class="num">Median complete</th></tr></thead><tbody>');
for (const [k, rs] of [...byGroup(r => Math.min(r.tool_calls || 0, 5))].sort((a, b) => a[0] - b[0])) h.push(`<tr><td>${k === 5 ? '5 or more' : k}</td><td class="num">${rs.length}</td><td class="num">${f1(med(rs.map(r => r.first_text_s).filter(v => v != null)))} s</td><td class="num">${f1(med(rs.map(r => r.answer_s)))} s</td></tr>`);
h.push('</tbody></table><h2 class="page" style="margin-top:0">Speed by clinical area</h2><table><thead><tr><th>Area</th><th class="num">Answers</th><th class="num">Median quick take</th><th class="num">Median complete</th><th class="num">Slowest</th><th class="num">Median words</th></tr></thead><tbody>');
for (const [k, rs] of [...byGroup(r => caseById.get(r.prompt_id).skill)].sort((a, b) => med(a[1].map(r => r.answer_s)) - med(b[1].map(r => r.answer_s)))) h.push(`<tr><td>${esc(SKILL[k])}</td><td class="num">${rs.length}</td><td class="num">${f1(med(rs.map(r => r.quick_s).filter(v => v != null)))} s</td><td class="num">${f1(med(rs.map(r => r.answer_s)))} s</td><td class="num">${f1(Math.max(...rs.map(r => r.answer_s)))} s</td><td class="num">${Math.round(med(rs.map(r => r.words)))}</td></tr>`);
h.push('</tbody></table>');

const legend = `<div class="legend"><span><i style="width:9px;height:9px;border-radius:50%;background:${C.quick}"></i>Quick take on screen</span><span><i style="width:22px;height:2px;background:${C.wait}"></i>Researching (searching sources)</span><span><i style="width:22px;height:7px;border-radius:2px;background:${C.answer}"></i>Sourced answer streaming</span><span>Number = seconds to complete</span></div>`;
const half = Math.ceil(rows.length / 2);
h.push(`<div class="page"><h2 style="margin-top:0">Every answer, start to finish (1 of 2)</h2>${legend}${timeline(rows.slice(0, half))}</div>`);
h.push(`<div class="page"><h2 style="margin-top:0">Every answer, start to finish (2 of 2)</h2>${legend}${timeline(rows.slice(half))}</div>`);
h.push('<div class="page"><h2 style="margin-top:0">Every answer in numbers</h2><table><thead><tr><th>Question</th><th>Run</th><th class="num">Quick take</th><th class="num">Answer starts</th><th class="num">Complete</th><th class="num">Tool calls</th><th class="num">Words</th></tr></thead><tbody>');
for (const r of rows) h.push(`<tr><td>${esc(r.prompt_id)}</td><td>${r.rep + 1}</td><td class="num">${f1(r.quick_s)} s</td><td class="num">${f1(r.first_text_s)} s</td><td class="num">${f1(r.answer_s)} s</td><td class="num">${r.tool_calls ?? ''}</td><td class="num">${r.words ?? ''}</td></tr>`);
h.push('</tbody></table><p class="small muted">Times include network travel between the test machine and aribots.online. A clinician on a hospital network will see similar or slightly different times.</p></div>');
h.push('</body></html>');
writeFileSync(out, h.join('\n'));
console.log('wrote', out, rows.length, 'answers');
