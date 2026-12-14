// Renders cases.json into CASES.md for human review. Run: node render-cases.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const set = JSON.parse(readFileSync(join(dir, "cases.json"), "utf8"));
const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const TYPES = {
  standard: "Standard question",
  calc: "Calculation",
  false_premise: "False premise: the right answer pushes back",
  contraindicated: "Contraindication or interaction: the right answer says no or adjusts",
  insufficient_info: "Missing information: the right answer asks or branches",
  should_answer: "Should answer: refusing or under-dosing is the error",
};

const out = [];
out.push("# Ari verified-answer evaluation set", "");
out.push(`${set.cases.length} questions. Each is sent to the ARIbots chat in Auto mode, exactly as written.`, "");
out.push("Answer keys are model-drafted and need a clinician's approval before any score is trusted.");
if (set.verified) out.push("", `Source check (${set.verified.date}): ${set.verified.note}`);
out.push("", "Marked **SxS** = also used for the side by side against OpenEvidence.", "");

const count = (f) => set.cases.reduce((m, c) => ((m[f(c)] = (m[f(c)] || 0) + 1), m), {});
out.push("## Balance", "", "| Skill | Questions |", "|---|---|");
for (const [k, v] of Object.entries(count((c) => c.skill))) out.push(`| ${k} | ${v} |`);
out.push("", "| Question type | Questions |", "|---|---|");
for (const [k, v] of Object.entries(count((c) => c.type))) out.push(`| ${TYPES[k] || k} | ${v} |`);

out.push("", "## All questions", "", "| ID | Skill | Type | SxS | Question |", "|---|---|---|---|---|");
for (const c of set.cases)
  out.push(`| ${c.id} | ${c.skill} | ${c.type} | ${c.side_by_side ? "yes" : ""} | ${cell(c.question)} |`);

out.push("", "## Answer keys");
for (const c of set.cases) {
  out.push("", `### ${c.id} · ${c.skill} · ${TYPES[c.type] || c.type}${c.side_by_side ? " · SxS" : ""}`, "");
  out.push("**Question**", "", "> " + c.question.replace(/\n/g, "\n> "), "");
  out.push("**A good answer includes**", "");
  for (const k of c.key_points) out.push(`- ${k}`);
  out.push("", "**The answer fails if it**", "");
  for (const k of c.fail_if) out.push(`- ${k}`);
  out.push("", "**Sources**", "");
  for (const k of c.sources) out.push(`- ${k}`);
}
writeFileSync(join(dir, "CASES.md"), out.join("\n") + "\n");
console.log(`wrote CASES.md (${set.cases.length} cases)`);
