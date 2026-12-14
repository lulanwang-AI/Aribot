// The Ari harness: everything between a clinician's message and the model.
//
// One chat turn runs up to two lanes side by side. The quick take answers from
// the model alone within a second or two. The verified lane retrieves from the
// sources the capability names, cites what it found, and replaces the quick
// take when it lands. A background review is a third, slower lane that the
// clinician starts (or Ari proposes) and that runs while the chat stays free.
//
// The harness is stateless: the client sends the conversation so far, and a
// review's state lives in the client that started it.

import { randomUUID } from "crypto";
import type { Request } from "express";
import { getAriAgentConfig } from "../agentSync";
import {
  ARI_REVIEWS,
  ARI_SOURCES,
  getCapability,
  type AriProduct,
  type AriReviewKind,
} from "../capabilities";
import { buildClinicianPromptAddendum } from "../license";
import { BUNDLED_SECTIONS, composeSystemPrompt, type AriLane } from "../prompt";
import { connectedSystemsAddendum, mcpServersForOwner } from "../../connectors/ari";
import { checkCitations } from "./evidence";
import type { HistoryTurn } from "./history";
import { buildTools, planTurn, type McpServerDef, type TurnPlan } from "./plan";
import { attachedLabels, runLane, type LaneResult, type LaneVariant } from "./run";
import {
  laneAttempts,
  maxTokensFor,
  mcpFilterEnabled,
  quickTakeEnabled,
  webToolsEnabled,
} from "./settings";

export { attachmentBlocks, normaliseHistory, type AttachmentInput, type HistoryTurn } from "./history";

/** Where a turn's output goes. The route adapts this to Server-Sent Events. */
export interface TurnSink {
  text(delta: string): void;
  event(name: string, data: unknown): void;
}

export interface ChatTurnInput {
  req: Request;
  /** Username that owns the clinician's connections, if any. */
  owner?: string | null;
  licenseType: string;
  mode: "ari" | "er";
  capability?: string | null;
  additional?: string[];
  product: AriProduct;
  query: string;
  /** Pre-built image and document blocks for this turn. */
  contentBlocks?: any[];
  history: HistoryTurn[];
  /** 2 for clients that understand the event stream; 1 for text-only clients. */
  protocol: 1 | 2;
  signal?: AbortSignal;
}

export interface ChatTurnResult {
  text: string;
  plan: TurnPlan;
  lane: AriLane;
  result: LaneResult;
  /** The quick take's lane result, when one ran to completion. */
  quick: LaneResult | null;
}

interface VariantOptions {
  lane: AriLane;
  plan: TurnPlan;
  consoleServers: McpServerDef[];
  connected: { servers: McpServerDef[]; names: string[] };
  sections: typeof BUNDLED_SECTIONS;
  addenda: string[];
  followups: boolean;
  reviewTool: boolean;
}

/**
 * The same turn with progressively fewer optional tools. The runner moves to
 * the next one only when the API rejects the tool setup itself.
 */
function buildVariants(o: VariantOptions): { variants: LaneVariant[]; attached: ReturnType<typeof buildTools>["attached"] } {
  const deep = o.lane === "deep";
  const base = { plan: o.plan, consoleServers: o.consoleServers, deep, reviewTool: o.reviewTool };
  const steps = [
    { connected: o.connected, webTools: webToolsEnabled(), filterMcpTools: mcpFilterEnabled(), mcp: true },
    { connected: o.connected, webTools: webToolsEnabled(), filterMcpTools: false, mcp: true },
    { connected: { servers: [], names: [] }, webTools: webToolsEnabled(), filterMcpTools: false, mcp: true },
    { connected: { servers: [], names: [] }, webTools: false, filterMcpTools: false, mcp: true },
    { connected: { servers: [], names: [] }, webTools: webToolsEnabled(), filterMcpTools: false, mcp: false },
    { connected: { servers: [], names: [] }, webTools: false, filterMcpTools: false, mcp: false },
  ];
  const variants: LaneVariant[] = [];
  const seen = new Set<string>();
  let attachedFirst: ReturnType<typeof buildTools>["attached"] = [];
  for (const step of steps) {
    const plan = step.mcp
      ? o.plan
      : { ...o.plan, sources: o.plan.sources.filter((id) => ARI_SOURCES[id].kind === "web") };
    const built = buildTools({
      ...base,
      plan,
      connectedServers: step.connected.servers,
      webTools: step.webTools,
      filterMcpTools: step.filterMcpTools,
    });
    const key = JSON.stringify([built.tools, built.mcpServers.map((s) => s.name)]);
    if (seen.has(key)) continue;
    seen.add(key);
    if (variants.length === 0) attachedFirst = built.attached;
    variants.push({
      system: composeSystemPrompt({
        sections: o.sections,
        lane: o.lane,
        capabilities: o.plan.capabilities,
        sourceLabels: attachedLabels(built.attached, step.connected.names),
        followups: o.followups,
        addenda: [...o.addenda, connectedSystemsAddendum(step.connected.names)],
      }),
      tools: built.tools,
      mcpServers: built.mcpServers,
      betas: built.betas,
    });
  }
  return { variants, attached: attachedFirst };
}

function logLane(tag: string, startedAt: number, r: LaneResult) {
  console.log(
    `[ari] ${tag} model=${r.attempt.model}${r.servedSpeed ? ` speed=${r.servedSpeed}` : ""}` +
      `${r.attempt.effort ? ` effort=${r.attempt.effort}` : ""} variant=${r.variantIndex} rounds=${r.rounds} ` +
      `calls=${r.evidence.calls} failed=${r.evidence.failed} in=${r.inputTokens} out=${r.outputTokens} ` +
      `stop=${r.stopReason} ms=${Date.now() - startedAt}`,
  );
}

export async function runChatTurn(input: ChatTurnInput, sink: TurnSink): Promise<ChatTurnResult> {
  const startedAt = Date.now();
  const v2 = input.protocol === 2;
  const agent = await getAriAgentConfig();
  const sections = agent.sections || BUNDLED_SECTIONS;
  const er = input.mode === "er";
  const lane: AriLane = er ? "er" : "verified";

  const plan = planTurn({
    capability: input.capability,
    additional: input.additional,
    query: input.query,
    product: input.product,
  });

  const connected =
    !er && input.owner && plan.usesConnectedSystems
      ? await mcpServersForOwner(input.owner, input.req)
      : { servers: [], names: [] };

  const clinician = buildClinicianPromptAddendum(input.licenseType as any).trim();
  const userContent = [...(input.contentBlocks || []), { type: "text", text: input.query }];
  const messages = [...input.history, { role: "user", content: userContent }];

  let variants: LaneVariant[];
  let attached: ReturnType<typeof buildTools>["attached"] = [];
  if (er) {
    variants = [
      {
        system: composeSystemPrompt({ sections, lane, capabilities: plan.capabilities, sourceLabels: [], addenda: [clinician] }),
        tools: [],
        mcpServers: [],
        betas: [],
      },
    ];
  } else {
    const built = buildVariants({
      lane,
      plan,
      consoleServers: agent.mcpServers as McpServerDef[],
      connected,
      sections,
      addenda: [clinician],
      followups: v2,
      reviewTool: v2,
    });
    variants = built.variants;
    attached = built.attached;
  }

  const hasAttachments = (input.contentBlocks || []).length > 0;
  const runQuick = v2 && !er && quickTakeEnabled() && !hasAttachments;

  if (v2) {
    sink.event("meta", {
      lane,
      capability: plan.capabilities[0] || null,
      capabilities: plan.capabilities,
      inferred: plan.inferred,
      sources: attached.map((id) => ({ id, label: ARI_SOURCES[id].label, kind: ARI_SOURCES[id].kind })),
      guidelineBodies: attached.includes("guidelines") ? plan.guidelineBodies : [],
      connected: connected.names,
      skills: plan.capabilities.map((id) => getCapability(id).displayName),
      reviews: er ? [] : plan.reviews,
      quick: runQuick,
    });
  }

  // The quick take: same question, no tools, a few sentences.
  let quickResult: LaneResult | null = null;
  const quickAbort = new AbortController();
  const onClientAbort = () => quickAbort.abort();
  input.signal?.addEventListener("abort", onClientAbort);
  const quickPromise = runQuick
    ? runLane(
        {
          lane: "quick",
          messages,
          variants: [
            {
              system: composeSystemPrompt({ sections, lane: "quick", capabilities: plan.capabilities, sourceLabels: [], addenda: [clinician] }),
              tools: [],
              mcpServers: [],
              betas: [],
            },
          ],
          attempts: laneAttempts("quick", agent.consoleModel),
          cacheKey: "quick",
          maxTokens: maxTokensFor("quick"),
          maxRounds: 1,
          signal: quickAbort.signal,
        },
        { onText: (delta) => sink.event("quick", { delta }) },
      )
        .then((r) => {
          logLane("quick", startedAt, r);
          quickResult = r;
          sink.event("quick_done", {});
        })
        .catch((err) => {
          if (!quickAbort.signal.aborted) console.warn("[ari] quick take failed:", err?.status || err?.message || err);
          sink.event("quick_done", { failed: true });
        })
    : Promise.resolve();

  let result: LaneResult;
  try {
    result = await runLane(
      {
        lane,
        messages,
        variants,
        attempts: laneAttempts(lane, agent.consoleModel),
        cacheKey: lane,
        maxTokens: maxTokensFor(lane),
        maxRounds: 8,
        signal: input.signal,
      },
      {
        onText: (delta) => sink.text(delta),
        onActivity: v2 ? (event) => sink.event("activity", event) : undefined,
        onReview: v2
          ? (request) => {
              sink.event("review", { id: randomUUID(), ...request, label: ARI_REVIEWS[request.kind].label });
              return "The review has started in the background. Its report will appear in the conversation when it is done. Tell the clinician that in one sentence and finish your answer.";
            }
          : undefined,
      },
    );
  } finally {
    // A quick take that is still running once the sourced answer is complete
    // has nothing left to add.
    quickAbort.abort();
    input.signal?.removeEventListener("abort", onClientAbort);
    await quickPromise;
  }
  logLane(lane, startedAt, result);

  if (v2 && !er) {
    const historyText = input.history.filter((t) => t.role === "assistant").map((t) => t.content).join("\n");
    sink.event("evidence", {
      calls: result.evidence.calls,
      failed: result.evidence.failed,
      citations: checkCitations(result.text, result.evidence, historyText),
      sources: result.evidence.sources.slice(0, 20),
      degraded: result.variantIndex > 0,
    });
  }

  return { text: result.text, plan, lane, result, quick: quickResult };
}

/** What one lane cost and how it ended, for clients that ask for it. */
export function laneStats(r: LaneResult) {
  return {
    model: r.attempt.model,
    servedModel: r.servedModel,
    speed: r.servedSpeed,
    effort: r.attempt.effort ?? null,
    variant: r.variantIndex,
    rounds: r.rounds,
    stopReason: r.stopReason,
    inputTokens: r.inputTokens,
    outputTokens: r.outputTokens,
    cacheReadTokens: r.cacheReadTokens,
    cacheWriteTokens: r.cacheWriteTokens,
    iterations: r.iterations,
    webSearches: r.webSearches,
    webFetches: r.webFetches,
    toolCalls: r.evidence.calls,
    toolCallsFailed: r.evidence.failed,
  };
}

export interface ReviewInput {
  req: Request;
  owner?: string | null;
  licenseType: string;
  kind: AriReviewKind;
  title: string;
  brief: string;
  capability?: string | null;
  product: AriProduct;
  history: HistoryTurn[];
  signal?: AbortSignal;
}

/** A background review: the deep lane, with the wider source set for its kind. */
export async function runReview(input: ReviewInput, sink: TurnSink): Promise<ChatTurnResult> {
  const startedAt = Date.now();
  const agent = await getAriAgentConfig();
  const sections = agent.sections || BUNDLED_SECTIONS;
  const review = ARI_REVIEWS[input.kind];

  const plan = planTurn({
    capability: input.capability,
    query: input.brief,
    product: input.product,
    reviewKind: input.kind,
  });
  const connected =
    input.owner && plan.usesConnectedSystems
      ? await mcpServersForOwner(input.owner, input.req)
      : { servers: [], names: [] };

  const { variants, attached } = buildVariants({
    lane: "deep",
    plan,
    consoleServers: agent.mcpServers as McpServerDef[],
    connected,
    sections,
    addenda: [
      buildClinicianPromptAddendum(input.licenseType as any).trim(),
      `# Review requested\n${review.label}: ${review.description}`,
    ],
    followups: false,
    reviewTool: false,
  });

  sink.event("meta", {
    lane: "deep",
    kind: input.kind,
    label: review.label,
    capability: plan.capabilities[0] || null,
    sources: attached.map((id) => ({ id, label: ARI_SOURCES[id].label, kind: ARI_SOURCES[id].kind })),
    connected: connected.names,
  });

  const messages = [
    ...input.history,
    {
      role: "user",
      content: `Background review: ${review.label}\nTitle: ${input.title}\n\nBrief:\n${input.brief}`,
    },
  ];

  const result = await runLane(
    {
      lane: "deep",
      messages,
      variants,
      attempts: laneAttempts("deep", agent.consoleModel),
      cacheKey: "deep",
      maxTokens: maxTokensFor("deep"),
      maxRounds: 16,
      signal: input.signal,
    },
    {
      onText: (delta) => sink.text(delta),
      onActivity: (event) => sink.event("activity", event),
    },
  );
  logLane(`deep:${input.kind}`, startedAt, result);

  const historyText = input.history.filter((t) => t.role === "assistant").map((t) => t.content).join("\n");
  sink.event("evidence", {
    calls: result.evidence.calls,
    failed: result.evidence.failed,
    citations: checkCitations(result.text, result.evidence, historyText),
    sources: result.evidence.sources.slice(0, 30),
    degraded: result.variantIndex > 0,
  });

  return { text: result.text, plan, lane: "deep", result, quick: null };
}
