/**
 * Live smoke and latency test for the Ari harness.
 *
 * Runs real clinical questions through the same code the chat endpoint uses
 * and reports what a clinician would experience: time to the quick take,
 * time to the first tool call, time to the first sourced text, total time,
 * the sources called, and how many references were confirmed as retrieved.
 *
 *   pnpm --filter @workspace/api-server run ari:smoke -- --out=tmp/ari-smoke.json
 *   ... -- --only=pharmacy            (one case)
 *   ... -- --review                   (also run one background review)
 *
 * Run it from the api-server directory. It needs ANTHROPIC_API_KEY and spends
 * a few cents per run. Questions are synthetic and contain no patient data.
 */
import fs from "fs";
import { runChatTurn, runReview, type TurnSink } from "../src/ari/harness";

const OUT = (process.argv.find((a) => a.startsWith("--out=")) || "").slice(6);
const ONLY = (process.argv.find((a) => a.startsWith("--only=")) || "").slice(7);
const REVIEW = process.argv.includes("--review");

interface Case {
  name: string;
  mode: "ari" | "er";
  capability: string | null;
  product: "aribots" | "amr";
  query: string;
}

const CASES: Case[] = [
  { name: "pharmacy", mode: "ari", capability: "pharmacy", product: "aribots", query: "Apixaban dosing for atrial fibrillation in an 82-year-old, 58 kg, creatinine 1.6 mg/dL. Which dose and why?" },
  { name: "stewardship-auto", mode: "ari", capability: null, product: "aribots", query: "Empiric antibiotics for community-acquired pneumonia in an adult admitted to the ward, no MRSA or Pseudomonas risk factors. Region: United States." },
  { name: "protocols", mode: "ari", capability: "clinical_protocols", product: "aribots", query: "Adult DKA with potassium 3.1 on presentation. What do I do first and when do I start insulin?" },
  { name: "billing", mode: "ari", capability: "cms_billing", product: "aribots", query: "Is continuous glucose monitoring covered by Medicare for a type 2 diabetic on basal insulin only?" },
  { name: "calculator", mode: "ari", capability: "calculators", product: "aribots", query: "CHA2DS2-VASc for a 72-year-old woman with hypertension and a prior TIA." },
  { name: "amr-allergy", mode: "ari", capability: "allergy_assessment", product: "amr", query: "Childhood penicillin rash, no details. Is cefazolin safe for MSSA bacteraemia?" },
  { name: "er", mode: "er", capability: null, product: "aribots", query: "Adult anaphylaxis after a bee sting, stridor, BP 78/40. Immediate steps." },
];

async function runCase(c: Case) {
  const t0 = Date.now();
  const at = () => Date.now() - t0;
  const m: any = { name: c.name, quickFirstMs: null, quickDoneMs: null, firstToolMs: null, firstTextMs: null, totalMs: null, tools: [] as string[], quick: "", events: {} as Record<string, number> };
  let text = "";
  const sink: TurnSink = {
    text(delta) {
      if (m.firstTextMs === null) m.firstTextMs = at();
      text += delta;
    },
    event(name, data: any) {
      m.events[name] = (m.events[name] || 0) + 1;
      if (name === "meta") m.meta = { capability: data.capability, inferred: data.inferred, sources: (data.sources || []).map((s: any) => s.id), quick: data.quick };
      if (name === "quick") {
        if (m.quickFirstMs === null) m.quickFirstMs = at();
        m.quick += data.delta;
      }
      if (name === "quick_done") m.quickDoneMs = at();
      if (name === "activity") {
        if (data.phase === "start") {
          if (m.firstToolMs === null) m.firstToolMs = at();
          m.tools.push(`${data.source}:${data.tool}${data.detail ? ` (${String(data.detail).slice(0, 60)})` : ""}`);
        } else if (data.ok === false) m.tools.push(`FAILED ${data.source}:${data.tool}`);
      }
      if (name === "review") m.reviewRequested = { kind: data.kind, title: data.title };
      if (name === "evidence") {
        const by: Record<string, number> = {};
        for (const cit of data.citations || []) by[cit.status] = (by[cit.status] || 0) + 1;
        m.evidence = { calls: data.calls, failed: data.failed, citations: by, degraded: data.degraded };
      }
    },
  };
  try {
    const r = await runChatTurn(
      { req: {} as any, owner: null, licenseType: "MD", mode: c.mode, capability: c.capability, product: c.product, query: c.query, history: [], protocol: 2 },
      sink,
    );
    m.totalMs = at();
    m.model = r.result.attempt.model;
    m.speed = r.result.servedSpeed;
    m.effort = r.result.attempt.effort;
    m.variant = r.result.variantIndex;
    m.rounds = r.result.rounds;
    m.tokens = { in: r.result.inputTokens, out: r.result.outputTokens };
    m.stop = r.result.stopReason;
    m.words = text.split(/\s+/).filter(Boolean).length;
    m.answer = text;
  } catch (err: any) {
    m.totalMs = at();
    m.error = `${err?.status || ""} ${String(err?.message || err).slice(0, 300)}`.trim();
  }
  return m;
}

async function runOneReview() {
  const t0 = Date.now();
  const m: any = { name: "review:guideline_crosscheck", tools: [] as string[], firstTextMs: null };
  let text = "";
  try {
    const r = await runReview(
      {
        req: {} as any,
        owner: null,
        licenseType: "MD",
        kind: "guideline_crosscheck",
        title: "Corticosteroids in severe community-acquired pneumonia",
        brief: "Compare what current major guidelines recommend on systemic corticosteroids for adults with severe community-acquired pneumonia, including any update after the CAPE COD trial. State where they differ and the strength of each recommendation.",
        capability: "antibiotic_stewardship",
        product: "aribots",
        history: [],
      },
      {
        text(delta) {
          if (m.firstTextMs === null) m.firstTextMs = Date.now() - t0;
          text += delta;
        },
        event(name, data: any) {
          if (name === "activity" && data.phase === "start") m.tools.push(`${data.source}:${data.tool}`);
          if (name === "evidence") {
            const by: Record<string, number> = {};
            for (const cit of data.citations || []) by[cit.status] = (by[cit.status] || 0) + 1;
            m.evidence = { calls: data.calls, failed: data.failed, citations: by };
          }
        },
      },
    );
    m.model = r.result.attempt.model;
    m.effort = r.result.attempt.effort;
    m.tokens = { in: r.result.inputTokens, out: r.result.outputTokens };
    m.words = text.split(/\s+/).filter(Boolean).length;
    m.report = text;
  } catch (err: any) {
    m.error = `${err?.status || ""} ${String(err?.message || err).slice(0, 300)}`.trim();
  }
  m.totalMs = Date.now() - t0;
  return m;
}

async function main() {
  const results: any[] = [];
  const save = () => OUT && fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  for (const c of CASES) {
    if (ONLY && c.name !== ONLY) continue;
    const m = await runCase(c);
    results.push(m);
    save();
    console.log(
      `${m.error ? "FAIL" : "ok  "} ${m.name.padEnd(18)} quick=${m.quickFirstMs ?? "-"}ms tool=${m.firstToolMs ?? "-"}ms text=${m.firstTextMs ?? "-"}ms total=${m.totalMs}ms ` +
        `calls=${m.evidence?.calls ?? 0} refs=${JSON.stringify(m.evidence?.citations || {})} ${m.error || ""}`,
    );
  }
  if (REVIEW) {
    const m = await runOneReview();
    results.push(m);
    save();
    console.log(`${m.error ? "FAIL" : "ok  "} ${m.name} total=${m.totalMs}ms calls=${m.evidence?.calls ?? 0} refs=${JSON.stringify(m.evidence?.citations || {})} ${m.error || ""}`);
  }
  console.log(`smoke complete: ${results.filter((r) => !r.error).length}/${results.length} ok`);
  process.exit(results.some((r) => r.error) ? 1 : 0);
}

main();
