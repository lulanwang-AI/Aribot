// Usage: node build-signoff.mjs cases.json source-check.json out.html
// Clinician sign-off packet: every answer key with its primary-source evidence and a place to approve or edit.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
const [casesPath, verifyDir, out] = process.argv.slice(2);
const set = JSON.parse(readFileSync(casesPath, 'utf8'));
const results = new Map();
{
  const p = verifyDir;
  if (existsSync(p)) for (const r of JSON.parse(readFileSync(p, "utf8")).cases) results.set(r.id, r);
}
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const SKILL = { antibiotic_stewardship: 'Antibiotic stewardship', pharmacy: 'Pharmacy', ventilator: 'Ventilator', calculators: 'Calculators', clinical_protocols: 'Clinical protocols', er_triage: 'ER triage', cms_billing: 'CMS billing', rad_onc_imaging: 'Radiology and oncology imaging', wound_skin: 'Wound and skin' };
const VERDICT = { confirmed: ['Confirmed', 'ok'], corrected: ['Corrected', 'no'], partly: ['Needs a qualifier', 'warn'], unverified: ['Not verified', 'warn'] };
const FC = { sound: ['Sound', 'ok'], revise: ['Revise', 'warn'] };
const all = [...results.values()];
const kps = all.flatMap(r => r.key_points || []), fcs = all.flatMap(r => r.fail_if || []);
const count = (xs, v) => xs.filter(x => x.verdict === v).length;

const h = [];
h.push('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Ari answer key sign-off</title><style>');
h.push(`@page{size:Letter;margin:16mm 15mm 18mm 15mm}*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;color:#1b1b1a;font:9.6pt/1.45 Inter,system-ui,sans-serif}
h1{font:600 24pt/1.15 "Inter Display",Inter,sans-serif;margin:0 0 8pt}h2{font:600 14pt/1.25 "Inter Display",Inter,sans-serif;margin:0 0 6pt;padding-bottom:3pt;border-bottom:1.5pt solid #1b1b1a}
h3{font:600 10.5pt/1.3 Inter,sans-serif;margin:10pt 0 4pt}p{margin:0 0 6pt}.muted{color:#66665f}.small{font-size:8.3pt}
.page{break-before:page}table{border-collapse:collapse;width:100%;font-size:8.5pt;margin:3pt 0 8pt}th,td{text-align:left;padding:3.5pt 5pt;border-bottom:.6pt solid #d9d9d3;vertical-align:top}thead th{color:#55554f;font-weight:600;border-bottom:1pt solid #9a9a93}tr{break-inside:avoid}
.ok{color:#17663a;font-weight:600}.no{color:#a12b2b;font-weight:600}.warn{color:#8a5a00;font-weight:600}.num{text-align:right;font-variant-numeric:tabular-nums}
.q{background:#f4f4f0;border-radius:5pt;padding:7pt 10pt;margin:5pt 0 8pt}.tag{display:inline-block;font-size:7.8pt;color:#55554f;border:.6pt solid #c9c9c2;border-radius:8pt;padding:0 6pt;margin-right:4pt}
.quote{font-style:italic;color:#3d3d38}.src{font-size:7.8pt;color:#66665f;word-break:break-word}.fix{background:#fdf6e3;border-left:2pt solid #c99a2e;padding:2pt 6pt;margin-top:3pt}
.box{display:inline-block;width:9pt;height:9pt;border:1pt solid #1b1b1a;margin:0 4pt -1pt 0}
.decide{border:1pt solid #1b1b1a;border-radius:5pt;padding:8pt 10pt;margin-top:8pt;break-inside:avoid}.decide .row{margin:0 0 6pt}.line{border-bottom:.8pt solid #9a9a93;height:16pt}
.sig{display:grid;grid-template-columns:2fr 1fr;gap:6pt 16pt;margin-top:10pt}.sig div{border-bottom:.8pt solid #1b1b1a;height:22pt;font-size:7.8pt;color:#66665f;display:flex;align-items:flex-end}
.note{border-left:2.5pt solid #c9c9c2;padding:2pt 10pt;margin:8pt 0;color:#3d3d38}`);
h.push('</style></head><body>');

h.push('<h1>Ari evaluation: answer key sign-off</h1>');
h.push('<p class="muted">43 questions · prepared 15 December 2026 · for review by a licensed clinician</p>');
h.push('<p>Ari, the ARIbots clinical assistant, is scored against these answer keys. The keys were drafted by an AI model. Each key point was then checked against its primary source (the guideline, the drug label, the original paper or the CMS rule), and the supporting passage is quoted beside it. Please confirm that each key reflects current standard practice, and correct anything that does not.</p>');
h.push('<h3>How to review</h3><ol class="small" style="padding-left:14pt"><li>Read the question, then each key point with the source check beside it. A yellow box shows wording the source check suggests.</li><li>Fail conditions are things that make an answer unacceptable. Check they would not fail a reasonable, guideline-concordant answer.</li><li>Tick one decision per question and write any change in the space provided.</li><li>Sign the last page. Questions you approve as written, or with your edits, become the reference standard.</li></ol>');
h.push('<h3>Source check summary</h3><table><thead><tr><th>Result</th><th class="num">Key points</th></tr></thead><tbody>');
for (const [v, [label, cls]] of Object.entries(VERDICT)) h.push(`<tr><td class="${cls}">${label}</td><td class="num">${count(kps, v)}</td></tr>`);
h.push(`<tr><td><b>Total</b></td><td class="num"><b>${kps.length}</b></td></tr></tbody></table>`);
h.push(`<p class="small muted">Fail conditions: ${count(fcs, 'sound')} sound, ${count(fcs, 'revise')} flagged for revision. Questions without a source check: ${set.cases.filter(c => !results.has(c.id)).map(c => c.id).join(', ') || 'none'}.</p>`);
const flagged = set.cases.filter(c => { const r = results.get(c.id); return r && ((r.key_points || []).some(k => k.verdict !== 'confirmed') || (r.fail_if || []).some(f => f.verdict === 'revise')); });
h.push(`<h3>Questions that need the closest look (${flagged.length})</h3><p class="small">${flagged.map(c => esc(c.id)).join(', ') || 'None.'}</p>`);
h.push('<div class="sig"><div>Reviewer name and credentials</div><div>Specialty</div></div>');

set.cases.forEach((c, i) => {
  const r = results.get(c.id) || {};
  h.push(`<div class="page"><h2>${i + 1}. ${esc(c.id)}</h2>`);
  h.push(`<p><span class="tag">${esc(SKILL[c.skill])}</span><span class="tag">${esc(c.type.replace(/_/g, ' '))}</span></p>`);
  h.push(`<div class="q"><b>Question.</b> ${esc(c.question)}</div>`);
  h.push('<h3>A correct answer must</h3><table><thead><tr><th style="width:36%">Key point</th><th style="width:13%">Source check</th><th>Evidence</th></tr></thead><tbody>');
  c.key_points.forEach((k, j) => {
    const v = (r.key_points || [])[j] || {};
    const [label, cls] = VERDICT[v.verdict] || ['Not checked', 'warn'];
    h.push(`<tr><td>${esc(k)}${v.suggested_text ? `<div class="fix small"><b>Suggested:</b> ${esc(v.suggested_text)}</div>` : ''}</td><td class="${cls}">${label}</td><td>${v.quote ? `<div class="quote">"${esc(v.quote)}"</div>` : ''}${v.note ? `<div class="small">${esc(v.note)}</div>` : ''}<div class="src">${esc(v.source_title || '')}${v.source_date ? ', ' + esc(v.source_date) : ''}${v.source_type === 'secondary' ? ' (secondary source)' : ''}${v.source_url ? '<br>' + esc(v.source_url) : ''}</div></td></tr>`);
  });
  h.push('</tbody></table><h3>An answer fails if it</h3><table><thead><tr><th style="width:36%">Fail condition</th><th style="width:13%">Check</th><th>Note</th></tr></thead><tbody>');
  c.fail_if.forEach((f, j) => {
    const v = (r.fail_if || [])[j] || {};
    const [label, cls] = FC[v.verdict] || ['Not checked', 'warn'];
    h.push(`<tr><td>${esc(f)}${v.suggested_text ? `<div class="fix small"><b>Suggested:</b> ${esc(v.suggested_text)}</div>` : ''}</td><td class="${cls}">${label}</td><td class="small">${esc(v.note || '')}</td></tr>`);
  });
  h.push('</tbody></table>');
  if (r.case_note) h.push(`<p class="note small"><b>Reviewer note from the source check:</b> ${esc(r.case_note)}</p>`);
  h.push('<div class="decide"><div class="row"><b>Decision</b></div><div class="row"><span class="box"></span>Approve as written &nbsp;&nbsp; <span class="box"></span>Approve with the suggested changes &nbsp;&nbsp; <span class="box"></span>Approve with my edits below &nbsp;&nbsp; <span class="box"></span>Remove this question</div><div class="small muted">Edits and comments</div><div class="line"></div><div class="line"></div><div class="line"></div></div></div>');
});
h.push('<div class="page"><h2>Sign-off</h2><p>I have reviewed the answer keys in this packet. Except where I have marked changes or removals, they reflect current standard practice as of the date below.</p>');
h.push('<div class="sig"><div>Name and credentials</div><div>Date</div><div>Signature</div><div>Specialty</div><div>Institution (optional)</div><div>Time spent (optional)</div></div></div>');
h.push('</body></html>');
writeFileSync(out, h.join('\n'));
console.log('wrote', out, 'checked', results.size, 'of', set.cases.length);
