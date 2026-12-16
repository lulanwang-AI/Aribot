/**
 * Ari harness checks. These cover the parts of the chat pipeline that decide
 * what a clinician sees without calling a model: which skill and sources a
 * question gets, how the prompt is assembled, how references are checked
 * against what was retrieved, and how the model ladder steps down.
 *
 *   pnpm --filter @workspace/api-server run test:ari
 *
 * Plain script, no test framework. A non-zero exit means a check failed.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  ACTIVE_CAPABILITY_IDS,
  AMR_CAPABILITY_IDS,
  ARI_REVIEWS,
  ARI_SOURCES,
  ARIBOTS_CAPABILITY_IDS,
  CAPABILITY_HARNESS,
  capabilitiesFor,
  isActiveCapability,
  productOf,
} from "../capabilities";
import {
  ARI_PROTOCOL_MARKER,
  BUNDLED_SECTIONS,
  composeSystemPrompt,
  parseProtocolPrompt,
  renderConsolePrompt,
} from "../prompt";
import { buildTools, inferCapability, planTurn, REVIEW_TOOL_NAME, routeScore } from "../harness/plan";
import { checkCitations, Evidence, normaliseUrl } from "../harness/evidence";
import { normaliseHistory } from "../harness/history";
import { laneAttempts, shouldStepDown } from "../harness/settings";
import { detectPhi } from "../phi";
import { addUsage, emptyUsage, foldUsage } from "../harness/usage";

let fails = 0;
function check(name: string, condition: boolean, detail = "") {
  console.log(`${condition ? "PASS" : "FAIL"}  ${name}${detail ? "  ::  " + detail : ""}`);
  if (!condition) fails += 1;
}

const here = path.dirname(fileURLToPath(import.meta.url));

// 1. The server and web copies of the registry are the same file.
const serverCopy = fs.readFileSync(path.resolve(here, "../capabilities.ts"), "utf-8");
const webCopy = fs.readFileSync(
  path.resolve(here, "../../../../aribots-web/src/shared/ari/capabilities.ts"),
  "utf-8",
);
check("capability registry: server and web copies are identical", serverCopy === webCopy);

// 2. Every capability is wired: harness entry, skill text, a known product.
check("15 capabilities, 9 general and 6 stewardship", ACTIVE_CAPABILITY_IDS.length === 15 && ARIBOTS_CAPABILITY_IDS.length === 9 && AMR_CAPABILITY_IDS.length === 6);
for (const id of ACTIVE_CAPABILITY_IDS) {
  const h = CAPABILITY_HARNESS[id];
  const ok =
    Boolean(h) &&
    h.sources.length > 0 &&
    h.sources.every((s) => Boolean(ARI_SOURCES[s])) &&
    h.reviews.every((r) => Boolean(ARI_REVIEWS[r])) &&
    (!h.sources.includes("guidelines") || h.guidelineDomains.length > 0) &&
    typeof BUNDLED_SECTIONS.skills[id] === "string" &&
    BUNDLED_SECTIONS.skills[id].length > 80;
  check(`capability wired: ${id}`, ok);
}
check("the six stewardship ids the web client sends are accepted", AMR_CAPABILITY_IDS.every((id) => isActiveCapability(id)));
check("product scoping", productOf("empiric_selection") === "amr" && productOf("pharmacy") === "aribots" && capabilitiesFor("amr").length === 6 && capabilitiesFor("aribots").length === 9);

// 3. Routing an unlabelled question.
const routed: Array<[string, string | null]> = [
  ["Vancomycin dosing for a 78-year-old with CrCl 35 and an interaction with tacrolimus", "pharmacy"],
  ["Initial ventilator settings for ARDS, plateau pressure is 34 on PEEP 10", "ventilator"],
  ["Is continuous glucose monitoring covered by Medicare, which LCD applies and what modifier", "cms_billing"],
  ["CHA2DS2-VASc score for a 72 year old woman with hypertension", "calculators"],
  ["Empiric antibiotic for hospital-acquired pneumonia with prior MRSA culture", "antibiotic_stewardship"],
  ["Stage this sacral pressure injury and pick a dressing for heavy exudate", "wound_skin"],
  ["hello", null],
  // Named scores, triage systems and protocols route on their own.
  ["ESI level for chest pressure and diaphoresis?", "er_triage"],
  ["Adult DKA with potassium 3.2, start insulin now?", "clinical_protocols"],
  ["CURB-65 for a 71-year-old with pneumonia", "calculators"],
  ["Gadolinium with eGFR 22?", "rad_onc_imaging"],
  // A dose with units, or a generic drug-name stem, points to pharmacy.
  ["Gabapentin 300 mg three times a day, eGFR 28, what should I change?", "pharmacy"],
  ["Nirmatrelvir with atorvastatin, what to do?", "pharmacy"],
  // Billing codes point to billing.
  ["Which ICD-10 code for type 2 diabetes with CKD stage 3?", "cms_billing"],
  // Short terms only count as whole words.
  ["Patient desires discharge today", null],
];
for (const [q, want] of routed) {
  const got = inferCapability(q, "aribots");
  check(`routes "${q.slice(0, 44)}..."`, got === want, `got ${got}`);
}
check("an acronym inside a longer word does not route", routeScore("this needs resistance testing", "er_triage") === 0);
check("an anchor term outscores a generic keyword", routeScore("CURB-65 for pneumonia", "calculators") > routeScore("CURB-65 for pneumonia", "antibiotic_stewardship"));
check("stewardship product routes within its own set", inferCapability("Childhood penicillin rash, is cefazolin safe, cross-reactivity?", "amr") === "allergy_assessment");

// 4. Turn planning.
const explicit = planTurn({ capability: "cms_billing", query: "anything", product: "aribots" });
check("explicit capability is kept and not marked inferred", explicit.capabilities[0] === "cms_billing" && !explicit.inferred);
check("billing does not attach connected clinical systems", explicit.usesConnectedSystems === false);
const inferred = planTurn({ query: "Vancomycin dosing with CrCl 35", product: "aribots" });
check("inferred capability is marked", inferred.inferred && inferred.capabilities[0] === "pharmacy");
const general = planTurn({ query: "hello", product: "aribots" });
check("no capability falls back to PubMed and guidelines", general.capabilities.length === 0 && general.sources.join() === "pubmed,guidelines");
const multi = planTurn({ capability: "pharmacy", additional: ["rad_onc_imaging", "pharmacy"], query: "x", product: "aribots" });
check("additional capabilities merge sources without duplicates", multi.capabilities.join() === "pharmacy,rad_onc_imaging" && multi.sources.includes("chembl") && multi.sources.includes("clinical-trials") && multi.sources.length <= 4);
const review = planTurn({ capability: "pharmacy", query: "x", product: "aribots", reviewKind: "trial_search" });
check("a review puts its own sources first", review.sources[0] === "clinical-trials");

// 5. Tool assembly.
const tools = buildTools({ plan: inferred, consoleServers: [], connectedServers: [], deep: false, webTools: true, filterMcpTools: true, reviewTool: true });
const pubmedSet = tools.tools.find((t) => t.type === "mcp_toolset" && t.mcp_server_name === "pubmed");
check("PubMed toolset enables only the turn tools", Boolean(pubmedSet) && pubmedSet.default_config.enabled === false && Object.keys(pubmedSet.configs).includes("search_articles") && !Object.keys(pubmedSet.configs).includes("find_related_articles"));
const search = tools.tools.find((t) => t.name === "web_search");
check("guideline search is domain restricted and capped", Boolean(search) && search.allowed_domains.includes("dailymed.nlm.nih.gov") && search.max_uses === 3);
check("every MCP server has exactly one toolset", tools.mcpServers.every((s) => tools.tools.filter((t) => t.mcp_server_name === s.name).length === 1));
check("review tool offered with the capability's kinds", tools.tools.some((t) => t.name === REVIEW_TOOL_NAME && t.input_schema.properties.kind.enum.includes("drug_safety")));
check("MCP and fetch betas are requested", tools.betas.includes("mcp-client-2025-11-20") && tools.betas.includes("web-fetch-2025-09-10"));
const noWeb = buildTools({ plan: inferred, consoleServers: [], connectedServers: [], deep: false, webTools: false, filterMcpTools: false, reviewTool: false });
check("web tools can be switched off", !noWeb.tools.some((t) => t.name === "web_search") && !noWeb.attached.includes("guidelines") && !noWeb.tools.some((t) => t.name === REVIEW_TOOL_NAME));
const override = buildTools({ plan: inferred, consoleServers: [{ type: "url", url: "https://example.test/mcp", name: "pubmed" }], connectedServers: [{ type: "url", url: "https://gw.test/mcp", name: "epic-1234", authorization_token: "t" }], deep: true, webTools: true, filterMcpTools: true, reviewTool: false });
check("Console server URL overrides the registry default", override.mcpServers.find((s) => s.name === "pubmed")?.url === "https://example.test/mcp");
check("connected systems are attached with their token", override.mcpServers.some((s) => s.name === "epic-1234" && s.authorization_token === "t"));
check("deep runs get the wider tool set and budgets", Object.keys(override.tools.find((t) => t.mcp_server_name === "pubmed").configs).includes("find_related_articles") && override.tools.find((t) => t.name === "web_search").max_uses === 8);

// 6. Prompt assembly.
const consoleText = renderConsolePrompt();
check("Console prompt carries the protocol marker", consoleText.startsWith(ARI_PROTOCOL_MARKER));
const parsed = parseProtocolPrompt(consoleText);
check("Console prompt round-trips through the parser", Boolean(parsed) && parsed!.core === BUNDLED_SECTIONS.core && parsed!.skills.pharmacy === BUNDLED_SECTIONS.skills.pharmacy && parsed!.lanes.deep === BUNDLED_SECTIONS.lanes.deep && parsed!.followups === BUNDLED_SECTIONS.followups);
check("an old Console prompt is not mistaken for the protocol", parseProtocolPrompt("You are Ari. FAST tier answers from memory.") === null);
const trimmed = parseProtocolPrompt(consoleText.replace(/<skill name="pharmacy"[\s\S]*?<\/skill>/, ""));
check("a skill deleted in the Console falls back to the bundled text", trimmed?.skills.pharmacy === BUNDLED_SECTIONS.skills.pharmacy);
const sys = composeSystemPrompt({ lane: "verified", capabilities: ["pharmacy"], sourceLabels: ["PubMed", "Society guidelines"], followups: true });
check("turn prompt loads only the chosen skill", sys.includes("# Skill: Pharmacy") && !sys.includes("Emergency Severity Index") && !sys.includes("This is rapid mode"));
check("turn prompt names the attached sources", sys.includes("Sources attached for this turn: PubMed, Society guidelines."));
check("follow-ups are requested only when asked", sys.includes("ari_followups") && !composeSystemPrompt({ lane: "verified", capabilities: [], sourceLabels: ["PubMed"] }).includes("ari_followups"));
check("quick take carries no follow-up or source lines", !composeSystemPrompt({ lane: "quick", capabilities: ["pharmacy"], sourceLabels: [], followups: true }).includes("ari_followups"));
check("a turn with no sources says so", composeSystemPrompt({ lane: "verified", capabilities: [], sourceLabels: [] }).includes("No retrieval sources could be attached"));

// 7. Evidence and reference checking.
const ev = new Evidence();
ev.addText('{"articles":[{"pmid":"34599691","title":"Surviving Sepsis Campaign","doi":"10.1097/CCM.0000000000005337"}]} PMID: 31573350');
ev.addSource({ title: "CAP guideline", url: "https://www.idsociety.org/practice-guideline/community-acquired-pneumonia-cap-in-adults/", origin: "guidelines" });
const answer = [
  "Give 30 mL/kg crystalloid within three hours [1].",
  '{"ari_citation":"Crit Care Med, 2021","n":1,"title":"Surviving Sepsis Campaign","doi_or_url":"https://doi.org/10.1097/CCM.0000000000005337","pmid":"34599691","evidence_class":"guideline"}',
  '{"ari_citation":"IDSA, 2019","n":2,"title":"CAP","doi_or_url":"https://idsociety.org/practice-guideline/community-acquired-pneumonia-cap-in-adults","pmid":"","evidence_class":"guideline"}',
  '{"ari_citation":"NEJM, 2001","n":3,"title":"Early goal-directed therapy","doi_or_url":"10.1056/NEJMoa010307","pmid":"11794169","evidence_class":"RCT"}',
  '{"ari_citation":"JAMA, 2017","n":4,"title":"Remembered","doi_or_url":"10.1001/jama.2017.0000","pmid":"","evidence_class":"RCT"}',
].join("\n");
const checks = checkCitations(answer, ev, 'earlier turn cited {"pmid":"11794169"}');
check("reference retrieved by PMID is confirmed", checks[0]?.status === "retrieved");
check("reference retrieved by URL is confirmed across www and trailing slash", checks[1]?.status === "retrieved");
check("reference from an earlier turn is marked as earlier", checks[2]?.status === "earlier");
check("reference never retrieved is flagged", checks[3]?.status === "unconfirmed");
check("a bare host does not confirm every page on that site", (() => {
  const e = new Evidence();
  e.addSource({ title: "", url: "https://www.cdc.gov/", origin: "guidelines" });
  return checkCitations('{"ari_citation":"CDC","n":1,"doi_or_url":"https://www.cdc.gov/sepsis/made-up-page"}', e)[0].status === "unconfirmed";
})());
check("URL normalising", normaliseUrl("https://www.NICE.org.uk/guidance/ng51/") === "nice.org.uk/guidance/ng51");

// 8. History.
const history = normaliseHistory([
  { role: "assistant", text: "orphan reply" },
  { role: "user", text: "first question" },
  { role: "assistant", text: 'answer [1]\n{"ari_followups":["a","b"]}' },
  { role: "user", text: "unanswered" },
]);
check("history opens with the user and ends with the assistant", history.length === 2 && history[0].role === "user" && history[1].role === "assistant");
check("follow-up suggestion lines are not sent back to the model", !history[1].content.includes("ari_followups"));
check("bad history input is ignored", normaliseHistory("nope").length === 0 && normaliseHistory([{ role: "system", text: "x" }]).length === 0);

// 9. Model ladder.
for (const name of ["ARI_CHAT_MODEL", "ARI_CHAT_SPEED", "ARI_CHAT_EFFORT", "ARI_DEEP_MODEL", "ARI_DEEP_SPEED", "ARI_LEGACY_MODEL", "ARI_QUICK_MODEL"]) delete process.env[name];
const ladder = laneAttempts("verified", null);
check("chat starts in fast mode with refusal fallbacks", ladder[0].speed === "fast" && ladder[0].fallbacks === true && ladder[0].effort === "medium");
check("the ladder ends on the legacy model with a plain request", ladder[ladder.length - 1].legacy === true && !ladder[ladder.length - 1].speed);
check("a background review runs at standard speed and high effort", !laneAttempts("deep", null)[0].speed && laneAttempts("deep", null)[0].effort === "high");
check("the Console model is honoured, without fast mode where unsupported", laneAttempts("verified", { id: "claude-sonnet-5-5", speed: "fast" })[0].model === "claude-sonnet-5-5" && !laneAttempts("verified", { id: "claude-sonnet-5-5", speed: "fast" })[0].speed);
process.env.ARI_CHAT_MODEL = "claude-opus-5-5";
check("an env var overrides the Console model", laneAttempts("verified", { id: "claude-sonnet-5-5" })[0].model === "claude-opus-5-5");
delete process.env.ARI_CHAT_MODEL;
check("step-down statuses", shouldStepDown(429) && shouldStepDown(404) && !shouldStepDown(500) && !shouldStepDown(undefined));

// --- The PHI guard: identifiers are rejected, ordinary clinical prose is not.
for (const q of [
  "the patient has chest pain and dyspnea",
  "patient with pneumonia and fever, what antibiotic?",
  "My patient takes simvastatin 40 mg nightly",
  "ED patient with septic shock: lactate 4.6, MAP 58",
  "pt has chest pain radiating to the left arm",
  "3 contiguous leads show ST elevation",
  "needs a 64 slice CT of the chest",
  "2 chest tubes in place after trauma",
  "78-year-old man, 82 kg, creatinine 2.6 mg/dL",
]) {
  check(`PHI guard lets clinical prose through: ${q.slice(0, 34)}`, detectPhi(q).ok, detectPhi(q).matchedPatterns.join(","));
}
for (const [q, pattern] of [
  ["Patient John Smith has a fever", "patient_name"],
  ["pt: Jane Doe, admitted overnight", "patient_name"],
  ["her name is Maria Lopez", "patient_name"],
  ["Mrs. Lopez is on warfarin", "honorific_name"],
  ["lives at 123 Main St", "address"],
  ["4567 Oak Avenue, second floor", "address"],
  ["MRN: 12345678", "mrn"],
  ["DOB 04/21/1989", "dob"],
  ["call 415-555-0134", "phone"],
] as const) {
  check(`PHI guard rejects an identifier: ${q.slice(0, 30)}`, detectPhi(q).matchedPatterns.includes(pattern), detectPhi(q).matchedPatterns.join(",") || "no match");
}

// ---- Token accounting ----------------------------------------------------
{
  // A request with no server-side tool: the closing event repeats the opening figures.
  let u = foldUsage(emptyUsage(), { input_tokens: 120, cache_read_input_tokens: 9000, cache_creation_input_tokens: 0, output_tokens: 1 });
  u = foldUsage(u, { input_tokens: 120, cache_read_input_tokens: 9000, cache_creation_input_tokens: 0, output_tokens: 800, iterations: null });
  check("usage: a plain request keeps the opening input figures", u.inputTokens === 120 && u.cacheReadTokens === 9000 && u.outputTokens === 800 && u.iterations === 1, JSON.stringify(u));

  // A request that ran tools: the closing event carries the running total.
  let t = foldUsage(emptyUsage(), { input_tokens: 120, cache_read_input_tokens: 9000, cache_creation_input_tokens: 0, output_tokens: 1 });
  t = foldUsage(t, {
    input_tokens: 5400,
    cache_read_input_tokens: 27000,
    cache_creation_input_tokens: 600,
    output_tokens: 2100,
    server_tool_use: { web_search_requests: 2, web_fetch_requests: 0 },
    iterations: [
      { type: "message", input_tokens: 120, cache_read_input_tokens: 9000, cache_creation_input_tokens: 0, output_tokens: 300 },
      { type: "message", input_tokens: 1800, cache_read_input_tokens: 9000, cache_creation_input_tokens: 600, output_tokens: 400 },
      { type: "message", input_tokens: 3480, cache_read_input_tokens: 9000, cache_creation_input_tokens: 0, output_tokens: 1400 },
    ],
  });
  check("usage: tool passes are counted from the closing event", t.inputTokens === 5400 && t.cacheReadTokens === 27000 && t.cacheWriteTokens === 600 && t.outputTokens === 2100, JSON.stringify(t));
  check("usage: passes and billed searches are recorded", t.iterations === 3 && t.webSearches === 2 && t.webFetches === 0, JSON.stringify(t));

  // A closing event that reports only a breakdown still adds up.
  let b = foldUsage(emptyUsage(), { input_tokens: 100, output_tokens: 1 });
  b = foldUsage(b, {
    input_tokens: null,
    cache_read_input_tokens: null,
    cache_creation_input_tokens: null,
    output_tokens: 50,
    iterations: [
      { type: "message", input_tokens: 100, cache_read_input_tokens: 10, cache_creation_input_tokens: 0, output_tokens: 20 },
      { type: "advisor_message", input_tokens: 9999, cache_read_input_tokens: 9999, cache_creation_input_tokens: 9999, output_tokens: 9999 },
      { type: "message", input_tokens: 700, cache_read_input_tokens: 10, cache_creation_input_tokens: 5, output_tokens: 60 },
    ],
  });
  check("usage: a breakdown alone is summed, without another model's passes", b.inputTokens === 800 && b.cacheReadTokens === 20 && b.cacheWriteTokens === 5 && b.outputTokens === 80 && b.iterations === 2, JSON.stringify(b));

  check("usage: a missing usage block changes nothing", JSON.stringify(foldUsage(t, undefined)) === JSON.stringify(t));
  const both = addUsage(u, t);
  check("usage: rounds add together", both.inputTokens === 5520 && both.outputTokens === 2900 && both.iterations === 4 && both.webSearches === 2, JSON.stringify(both));
}

// Prompt rules that came out of the evaluation.
check("core prompt forbids dosing an unverified drug", BUNDLED_SECTIONS.core.includes("Never dose what you cannot verify"));
check("quick take refuses to dose an unknown drug", BUNDLED_SECTIONS.lanes.quick!.includes("do not recognise a drug name"));
check("core prompt asks for exceptions and cutoffs", BUNDLED_SECTIONS.core.includes("Name the exceptions"));
for (const id of ARIBOTS_CAPABILITY_IDS) check(`skill lists recent changes: ${id}`, BUNDLED_SECTIONS.skills[id].includes("Recent changes to check for"));
check("console prompt round-trips with the new sections", parseProtocolPrompt(renderConsolePrompt())?.skills.pharmacy === BUNDLED_SECTIONS.skills.pharmacy);

console.log(fails === 0 ? "\nAll Ari harness checks passed." : `\n${fails} check(s) failed.`);
process.exit(fails === 0 ? 0 : 1);
