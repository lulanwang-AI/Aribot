// Decides, for one turn, which skills load into the prompt and which sources
// are attached. Pure functions with no I/O so they are cheap to test.

import {
  ARI_REVIEWS,
  ARI_SOURCES,
  CAPABILITY_HARNESS,
  capabilityIdsFor,
  harnessFor,
  isActiveCapability,
  type AriCapabilityId,
  type AriProduct,
  type AriReviewKind,
  type AriSourceId,
} from "../capabilities";

export interface TurnPlan {
  /** Primary capability first. Empty when nothing was chosen or inferred. */
  capabilities: AriCapabilityId[];
  /** True when the primary capability was inferred from the question. */
  inferred: boolean;
  sources: AriSourceId[];
  guidelineBodies: string[];
  guidelineDomains: string[];
  usesConnectedSystems: boolean;
  reviews: AriReviewKind[];
}

const MAX_SOURCES = 4;
const MAX_DEEP_SOURCES = 5;
const MAX_DOMAINS = 30;

/** Pick the capability whose keywords best match an unlabelled question. */
// A dose written with units ("81 mg", "1.5 g", "5000 units") is a strong sign of a drug question.
const DOSE_WITH_UNITS = /\b\d+(?:\.\d+)?\s?(?:mg|mcg|g|units?|meq|mmol)\b/;
// Generic drug names mostly end in a standard stem (USAN): atorvastatin, apixaban,
// gentamicin, metoprolol, lisinopril. A word with one of these endings points to pharmacy.
const DRUG_STEM =
  /\b[a-z]{3,}(?:statin|pril|sartan|olol|dipine|xaban|gatran|parin|floxacin|mycin|micin|cillin|penem|azole|conazole|vir|mab|nib|tide|gliflozin|gliptin|glutide|semide|thiazide|prazole|tidine|triptan|setron|oxetine|aline|azepam|zolam|done|codone|morphone|phylline|olone|sone|lukast|parib|ciclib|afil|terol|tropium)\b/;
// CPT (five digits, e.g. 99215) and ICD-10 (e.g. E11.22) codes point to billing.
// Cephalosporins share a prefix instead: cefazolin, ceftriaxone, cefepime.
const CEPH = /\bcef[a-z]{3,}\b/;
const BILLING_CODE = /\b(?:9\d{4}|[a-z]\d{2}\.\d{1,4})\b|\bicd-?10\b/;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Whether a routing term appears in the question. Short terms (four characters
 * or fewer, mostly acronyms such as ESI, DKA or RSI) must stand as a whole word,
 * so "esi" does not fire inside "resistance" or "desire".
 */
function hasTerm(text: string, term: string): boolean {
  if (term.length > 4) return text.includes(term);
  return new RegExp(`(^|[^a-z0-9])${escapeRegExp(term)}(?=$|[^a-z0-9])`).test(text);
}

/** How strongly a question points at one capability. */
export function routeScore(query: string, id: AriCapabilityId): number {
  const text = ` ${query.toLowerCase()} `;
  const h = CAPABILITY_HARNESS[id];
  let score = 0;
  for (const kw of h.keywords) if (hasTerm(text, kw)) score += kw.length > 6 ? 2 : 1;
  for (const a of h.anchors || []) if (hasTerm(text, a)) score += 3;
  if (id === "pharmacy" && DOSE_WITH_UNITS.test(text)) score += 2;
  if (id === "pharmacy" && (DRUG_STEM.test(text) || CEPH.test(text))) score += 2;
  if (id === "cms_billing" && BILLING_CODE.test(text)) score += 3;
  return score;
}

export function inferCapability(query: string, product: AriProduct): AriCapabilityId | null {
  let best: AriCapabilityId | null = null;
  let bestScore = 0;
  for (const id of capabilityIdsFor(product)) {
    const score = routeScore(query, id);
    if (score > bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return bestScore >= 2 ? best : null;
}

function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

export interface PlanInput {
  capability?: string | null;
  additional?: string[] | null;
  query: string;
  product: AriProduct;
  /** Set for a background review; widens the sources to what the review needs. */
  reviewKind?: AriReviewKind | null;
}

export function planTurn(input: PlanInput): TurnPlan {
  const explicit =
    input.capability && isActiveCapability(input.capability) ? input.capability : null;
  const inferredId = explicit ? null : inferCapability(input.query, input.product);
  const primary = explicit || inferredId;
  const extras = (input.additional || []).filter(
    (id): id is AriCapabilityId => isActiveCapability(id) && id !== primary,
  );
  const capabilities = unique([...(primary ? [primary] : []), ...extras]).slice(0, 3);

  const harnesses = capabilities.length > 0 ? capabilities.map((id) => harnessFor(id)) : [harnessFor(null)];
  let sources = unique(harnesses.flatMap((h) => h.sources));
  if (input.reviewKind) {
    sources = unique([...ARI_REVIEWS[input.reviewKind].sources, ...sources]).slice(0, MAX_DEEP_SOURCES);
  } else {
    sources = sources.slice(0, MAX_SOURCES);
  }

  return {
    capabilities,
    inferred: Boolean(!explicit && inferredId),
    sources,
    guidelineBodies: unique(harnesses.flatMap((h) => h.guidelineBodies)),
    guidelineDomains: unique(harnesses.flatMap((h) => h.guidelineDomains)).slice(0, MAX_DOMAINS),
    usesConnectedSystems: harnesses.some((h) => h.usesConnectedSystems),
    reviews: unique(harnesses.flatMap((h) => h.reviews)),
  };
}

export interface McpServerDef {
  type: "url";
  url: string;
  name: string;
  authorization_token?: string;
}

// The tools each source actually needs. MCP servers publish more than a chat
// turn uses, and every tool definition is paid for in tokens and latency on
// each request, so only these are enabled. A background review gets the
// wider set.
const SOURCE_TOOLS: Partial<Record<AriSourceId, { turn: string[]; deep: string[] }>> = {
  pubmed: {
    turn: ["search_articles", "get_article_metadata", "get_full_text_article", "lookup_article_by_citation"],
    deep: ["find_related_articles", "convert_article_ids"],
  },
  chembl: { turn: ["drug_search", "get_mechanism", "compound_search"], deep: ["get_admet", "get_bioactivity", "target_search"] },
  "clinical-trials": {
    turn: ["search_trials", "get_trial_details", "search_by_eligibility"],
    deep: ["analyze_endpoints", "search_by_sponsor"],
  },
  biorxiv: { turn: ["search_preprints", "get_preprint", "search_published_preprints"], deep: [] },
};

export interface ToolPlanOptions {
  plan: TurnPlan;
  /** MCP servers configured on the Console agent, matched to sources by name. */
  consoleServers: McpServerDef[];
  /** The clinician's own connected systems for this turn. */
  connectedServers: McpServerDef[];
  deep: boolean;
  webTools: boolean;
  filterMcpTools: boolean;
  /** Offer the background-review tool (new clients, normal turns only). */
  reviewTool: boolean;
}

export interface ToolPlan {
  mcpServers: McpServerDef[];
  tools: any[];
  /** Sources that ended up attached, for the prompt and the UI. */
  attached: AriSourceId[];
  betas: string[];
}

export const REVIEW_TOOL_NAME = "start_background_review";

export function buildTools(opts: ToolPlanOptions): ToolPlan {
  const mcpServers: McpServerDef[] = [];
  const tools: any[] = [];
  const attached: AriSourceId[] = [];
  const betas: string[] = [];

  for (const id of opts.plan.sources) {
    const source = ARI_SOURCES[id];
    if (source.kind === "web") {
      if (!opts.webTools || opts.plan.guidelineDomains.length === 0) continue;
      tools.push({
        type: "web_search_20250305",
        name: "web_search",
        max_uses: opts.deep ? 8 : 3,
        allowed_domains: opts.plan.guidelineDomains,
      });
      tools.push({
        type: "web_fetch_20250910",
        name: "web_fetch",
        max_uses: opts.deep ? 6 : 2,
        max_content_tokens: opts.deep ? 12000 : 6000,
        allowed_domains: opts.plan.guidelineDomains,
      });
      betas.push("web-fetch-2025-09-10");
      attached.push(id);
      continue;
    }
    // The Console agent's server list wins by name, so an endpoint can be
    // changed there; the registry default covers sources the Console lacks.
    const server =
      opts.consoleServers.find((s) => s.name === id) ||
      (source.url ? { type: "url" as const, url: source.url, name: id } : null);
    if (!server) continue;
    mcpServers.push({ type: "url", url: server.url, name: id, ...(server.authorization_token ? { authorization_token: server.authorization_token } : {}) });
    const allow = SOURCE_TOOLS[id];
    if (allow && opts.filterMcpTools) {
      const names = opts.deep ? [...allow.turn, ...allow.deep] : allow.turn;
      tools.push({
        type: "mcp_toolset",
        mcp_server_name: id,
        default_config: { enabled: false },
        configs: Object.fromEntries(names.map((n) => [n, { enabled: true }])),
      });
    } else {
      tools.push({ type: "mcp_toolset", mcp_server_name: id });
    }
    attached.push(id);
  }

  if (opts.plan.usesConnectedSystems) {
    for (const server of opts.connectedServers) {
      mcpServers.push(server);
      tools.push({ type: "mcp_toolset", mcp_server_name: server.name });
    }
  }
  if (mcpServers.length > 0) betas.push("mcp-client-2025-11-20");

  if (opts.reviewTool && opts.plan.reviews.length > 0) {
    tools.push({
      name: REVIEW_TOOL_NAME,
      description:
        "Start a deeper review that runs in the background while the clinician keeps working. " +
        "Use it only when the question needs more than a fast sourced answer, and only after answering what you can now. " +
        "Kinds: " +
        opts.plan.reviews.map((k) => `${k} (${ARI_REVIEWS[k].description})`).join(" ") +
        " The brief must stand on its own: the clinical question, the de-identified patient factors that matter, and what the report should settle.",
      input_schema: {
        type: "object",
        properties: {
          kind: { type: "string", enum: opts.plan.reviews },
          title: { type: "string", description: "Short title shown to the clinician, under 60 characters." },
          brief: { type: "string", description: "Self-contained instructions for the review." },
        },
        required: ["kind", "title", "brief"],
        additionalProperties: false,
      },
    });
  }

  return { mcpServers, tools, attached, betas: Array.from(new Set(betas)) };
}
