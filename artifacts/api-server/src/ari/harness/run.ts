// Runs one lane against the Messages API as a stream, and turns the raw event
// stream into what the chat window needs: text deltas, a live record of each
// tool call, and the evidence those calls returned.
//
// It also owns the two kinds of resilience a clinical chat needs: stepping
// down the model ladder when the preferred setup is refused, and dropping an
// optional source when it is the thing that failed, so one flaky server never
// costs the clinician their answer.

import { anthropic } from "../client";
import { ARI_SOURCES, isReviewKind, type AriReviewKind, type AriSourceId } from "../capabilities";
import type { AriLane } from "../prompt";
import { Evidence } from "./evidence";
import { REVIEW_TOOL_NAME } from "./plan";
import {
  rememberGood,
  shouldStepDown,
  startIndexFor,
  type ModelAttempt,
} from "./settings";

export interface ActivityEvent {
  id: string;
  phase: "start" | "end";
  tool: string;
  /** Source id from the registry, or the name of a connected system. */
  source: string;
  label: string;
  detail?: string;
  ok?: boolean;
  count?: number;
}

export interface ReviewRequest {
  kind: AriReviewKind;
  title: string;
  brief: string;
}

export interface LaneVariant {
  system: string;
  tools: any[];
  mcpServers: any[];
  betas: string[];
}

export interface LaneRequest {
  lane: AriLane;
  messages: any[];
  /** Most capable first. Later entries shed optional tools. */
  variants: LaneVariant[];
  attempts: ModelAttempt[];
  /** Identifies this lane's setup for the "last rung that worked" memory. */
  cacheKey: string;
  maxTokens: number;
  maxRounds: number;
  signal?: AbortSignal;
}

export interface LaneHandlers {
  onText?: (delta: string) => void;
  onActivity?: (event: ActivityEvent) => void;
  /** Called when the model starts a background review. Returns the tool result text. */
  onReview?: (request: ReviewRequest) => string;
}

export interface LaneResult {
  text: string;
  evidence: Evidence;
  stopReason: string;
  attempt: ModelAttempt;
  variantIndex: number;
  rounds: number;
  inputTokens: number;
  outputTokens: number;
  /** Prompt tokens read from and written to the cache, billed apart from inputTokens. */
  cacheReadTokens: number;
  cacheWriteTokens: number;
  servedSpeed: string | null;
  /** The model the API reports it answered with, which a fallback can change. */
  servedModel: string | null;
}

const MAX_SETUP_TRIES = 7;

function sourceLabel(source: string): string {
  return (ARI_SOURCES as Record<string, { label: string }>)[source]?.label || source;
}

function firstString(input: any, keys: string[]): string {
  if (!input || typeof input !== "object") return "";
  for (const k of keys) {
    const v = input[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (Array.isArray(v) && v.length > 0) return v.slice(0, 6).join(", ");
    if (typeof v === "number") return String(v);
  }
  for (const v of Object.values(input)) if (typeof v === "string" && v.trim()) return v.trim();
  return "";
}

function clip(text: string, max = 140): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

function describeCall(block: any): { tool: string; source: string; label: string; detail: string } {
  const input = block.input || {};
  if (block.type === "server_tool_use") {
    if (block.name === "web_search") {
      return { tool: "web_search", source: "guidelines", label: "Searching guidelines", detail: clip(firstString(input, ["query"])) };
    }
    if (block.name === "web_fetch") {
      let detail = firstString(input, ["url"]);
      try {
        const u = new URL(detail);
        detail = u.hostname.replace(/^www\./, "") + (u.pathname.length > 1 ? u.pathname : "");
      } catch {
        // Keep the raw value.
      }
      return { tool: "web_fetch", source: "guidelines", label: "Reading guideline", detail: clip(detail, 100) };
    }
    return { tool: String(block.name), source: "guidelines", label: "Working", detail: "" };
  }
  const source = String(block.server_name || "source");
  const tool = String(block.name || "tool");
  const verb = /search|find|lookup|list/i.test(tool) ? "Searching" : /get|fetch|read|detail/i.test(tool) ? "Reading" : "Querying";
  return {
    tool,
    source,
    label: `${verb} ${sourceLabel(source)}`,
    detail: clip(
      firstString(input, ["query", "term", "search_term", "q", "condition", "drug", "name", "keyword", "pmid", "pmids", "nct_id", "document_id"]),
    ),
  };
}

function collectInputIds(input: any, ev: Evidence) {
  if (!input || typeof input !== "object") return;
  for (const [k, v] of Object.entries(input)) {
    if (!/pmid|^ids?$|uid/i.test(k)) continue;
    const values = Array.isArray(v) ? v : [v];
    for (const one of values) {
      const s = String(one ?? "").trim();
      if (/^\d{5,9}$/.test(s)) ev.pmids.add(s);
    }
  }
}

function resultText(content: any): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((c) => (typeof c?.text === "string" ? c.text : "")).join("\n");
  }
  return "";
}

interface RoundOutcome {
  blocks: any[];
  stopReason: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  servedSpeed: string | null;
  servedModel: string | null;
  emitted: boolean;
}

async function streamRound(
  body: any,
  betas: string[],
  signal: AbortSignal | undefined,
  handlers: LaneHandlers,
  evidence: Evidence,
  onFirstOutput: () => void,
): Promise<RoundOutcome> {
  const stream: any = await anthropic.beta.messages.create(
    { ...body, stream: true },
    {
      ...(betas.length > 0 ? { headers: { "anthropic-beta": betas.join(",") } } : {}),
      ...(signal ? { signal } : {}),
    } as any,
  );

  const blocks: any[] = [];
  const partialJson = new Map<number, string>();
  const calls = new Map<string, any>();
  let stopReason = "end_turn";
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let servedSpeed: string | null = null;
  let servedModel: string | null = null;
  let emitted = false;
  const markOutput = () => {
    if (!emitted) {
      emitted = true;
      onFirstOutput();
    }
  };

  const finishBlock = (index: number) => {
    const block = blocks[index];
    if (!block) return;
    const json = partialJson.get(index);
    if (json !== undefined) {
      try {
        block.input = json.trim() ? JSON.parse(json) : {};
      } catch {
        block.input = {};
      }
      partialJson.delete(index);
    }
    if (block.type === "server_tool_use" || block.type === "mcp_tool_use") {
      // Code execution is plumbing for other server tools, not a step worth
      // showing a clinician.
      if (block.type === "server_tool_use" && !["web_search", "web_fetch"].includes(block.name)) return;
      calls.set(block.id, block);
      const d = describeCall(block);
      markOutput();
      handlers.onActivity?.({ id: block.id, phase: "start", ...d });
      return;
    }
    if (block.type === "web_search_tool_result") {
      const call = calls.get(block.tool_use_id);
      if (!call) return;
      const ok = Array.isArray(block.content);
      evidence.calls += 1;
      if (ok) {
        for (const r of block.content) {
          if (r?.url) evidence.addSource({ title: String(r.title || ""), url: String(r.url), origin: "guidelines" });
        }
      } else evidence.failed += 1;
      handlers.onActivity?.({ id: call.id, phase: "end", ...describeCall(call), ok, count: ok ? block.content.length : 0 });
      return;
    }
    if (block.type === "web_fetch_tool_result") {
      const call = calls.get(block.tool_use_id);
      if (!call) return;
      const ok = block.content?.type !== "web_fetch_tool_result_error";
      evidence.calls += 1;
      if (ok) {
        const url = String(block.content?.url || call.input?.url || "");
        evidence.addSource({ title: String(block.content?.content?.title || ""), url, origin: "guidelines" });
      } else evidence.failed += 1;
      handlers.onActivity?.({ id: call.id, phase: "end", ...describeCall(call), ok });
      return;
    }
    if (block.type === "mcp_tool_result") {
      const call = calls.get(block.tool_use_id);
      if (!call) return;
      const ok = block.is_error !== true;
      evidence.calls += 1;
      if (ok) {
        const text = resultText(block.content);
        evidence.addText(text);
        collectInputIds(call.input, evidence);
        if (call.server_name === "pubmed") {
          for (const m of text.matchAll(/"id"\s*:\s*"?(\d{7,9})"?/g)) evidence.pmids.add(m[1]);
        }
      } else evidence.failed += 1;
      handlers.onActivity?.({ id: call.id, phase: "end", ...describeCall(call), ok });
    }
  };

  for await (const event of stream) {
    switch (event.type) {
      case "message_start": {
        inputTokens += event.message?.usage?.input_tokens || 0;
        cacheReadTokens += event.message?.usage?.cache_read_input_tokens || 0;
        cacheWriteTokens += event.message?.usage?.cache_creation_input_tokens || 0;
        servedSpeed = event.message?.usage?.speed || servedSpeed;
        servedModel = event.message?.model || servedModel;
        break;
      }
      case "content_block_start": {
        blocks[event.index] = { ...event.content_block };
        const type = event.content_block?.type;
        if (type === "tool_use" || type === "server_tool_use" || type === "mcp_tool_use") {
          partialJson.set(event.index, "");
        }
        break;
      }
      case "content_block_delta": {
        const block = blocks[event.index];
        const delta = event.delta;
        if (!block || !delta) break;
        if (delta.type === "text_delta") {
          block.text = (block.text || "") + (delta.text || "");
          if (delta.text) {
            markOutput();
            handlers.onText?.(delta.text);
          }
        } else if (delta.type === "input_json_delta") {
          partialJson.set(event.index, (partialJson.get(event.index) || "") + (delta.partial_json || ""));
        } else if (delta.type === "thinking_delta") {
          block.thinking = (block.thinking || "") + (delta.thinking || "");
        } else if (delta.type === "signature_delta") {
          block.signature = delta.signature;
        } else if (delta.type === "citations_delta") {
          block.citations = [...(block.citations || []), delta.citation];
        }
        break;
      }
      case "content_block_stop": {
        finishBlock(event.index);
        break;
      }
      case "message_delta": {
        if (event.delta?.stop_reason) stopReason = event.delta.stop_reason;
        outputTokens += event.usage?.output_tokens || 0;
        if (event.usage?.input_tokens) inputTokens = Math.max(inputTokens, event.usage.input_tokens);
        break;
      }
      default:
        break;
    }
  }

  return {
    blocks: blocks.filter(Boolean),
    stopReason,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    servedSpeed,
    servedModel,
    emitted,
  };
}

function buildBody(req: LaneRequest, variant: LaneVariant, attempt: ModelAttempt, messages: any[]): { body: any; betas: string[] } {
  const betas = [...variant.betas];
  const body: any = {
    model: attempt.model,
    max_tokens: req.maxTokens,
    system: [{ type: "text", text: variant.system, cache_control: { type: "ephemeral" } }],
    messages,
  };
  if (variant.tools.length > 0) body.tools = variant.tools;
  if (variant.mcpServers.length > 0) body.mcp_servers = variant.mcpServers;
  if (!attempt.legacy) {
    if (attempt.effort) body.output_config = { effort: attempt.effort };
    if (attempt.speed) body.speed = attempt.speed;
    if (attempt.fallbacks) {
      body.fallbacks = "default";
      betas.push("server-side-fallback-2026-07-01");
    }
  }
  return { body, betas: Array.from(new Set(betas)) };
}

/** True when a 400 points at the tools or servers rather than the model setup. */
function isToolingError(err: any): boolean {
  const message = String(err?.error?.error?.message || err?.message || "").toLowerCase();
  return /mcp|tool|web_search|web_fetch|allowed_domains|server_name|configs|domain/.test(message);
}

/**
 * Run a lane to completion. Throws only when no rung of the ladder could
 * produce output, or when the stream fails after output has begun.
 */
export async function runLane(req: LaneRequest, handlers: LaneHandlers = {}): Promise<LaneResult> {
  const evidence = new Evidence();
  const messages = [...req.messages];
  let text = "";
  let rounds = 0;
  let inputTokens = 0;
  let outputTokens = 0;
  let cacheReadTokens = 0;
  let cacheWriteTokens = 0;
  let servedSpeed: string | null = null;
  let servedModel: string | null = null;
  let stopReason = "end_turn";

  let attemptIndex = startIndexFor(req.cacheKey, req.attempts.length);
  let variantIndex = 0;
  let setupTries = 0;
  let outputStarted = false;

  const wrapped: LaneHandlers = {
    ...handlers,
    onText: (delta) => {
      text += delta;
      handlers.onText?.(delta);
    },
  };

  while (rounds < req.maxRounds) {
    if (req.signal?.aborted) break;
    const attempt = req.attempts[attemptIndex];
    const variant = req.variants[variantIndex];
    const { body, betas } = buildBody(req, variant, attempt, messages);

    let outcome: RoundOutcome;
    try {
      outcome = await streamRound(body, betas, req.signal, wrapped, evidence, () => {
        outputStarted = true;
      });
    } catch (err: any) {
      if (req.signal?.aborted) break;
      setupTries += 1;
      const status: number | undefined = typeof err?.status === "number" ? err.status : undefined;
      // Once output has reached the clinician a retry would duplicate it.
      if (outputStarted || setupTries >= MAX_SETUP_TRIES) throw err;
      if (status === 400 && isToolingError(err) && variantIndex < req.variants.length - 1) {
        variantIndex += 1;
        continue;
      }
      if (shouldStepDown(status) && attemptIndex < req.attempts.length - 1) {
        attemptIndex += 1;
        continue;
      }
      if (variantIndex < req.variants.length - 1 && (status === 400 || status === undefined)) {
        variantIndex += 1;
        continue;
      }
      throw err;
    }

    rounds += 1;
    rememberGood(req.cacheKey, attemptIndex);
    inputTokens += outcome.inputTokens;
    outputTokens += outcome.outputTokens;
    cacheReadTokens += outcome.cacheReadTokens;
    cacheWriteTokens += outcome.cacheWriteTokens;
    servedSpeed = outcome.servedSpeed || servedSpeed;
    servedModel = outcome.servedModel || servedModel;
    stopReason = outcome.stopReason;

    if (outcome.stopReason === "pause_turn") {
      // A server tool is still working. Re-send with what arrived so far and
      // the API resumes where it stopped.
      messages.push({ role: "assistant", content: outcome.blocks });
      continue;
    }

    if (outcome.stopReason === "tool_use") {
      const results: any[] = [];
      for (const block of outcome.blocks) {
        if (block.type !== "tool_use") continue;
        const input = block.input || {};
        if (
          block.name === REVIEW_TOOL_NAME &&
          handlers.onReview &&
          typeof input.kind === "string" &&
          isReviewKind(input.kind) &&
          typeof input.brief === "string" &&
          input.brief.trim().length > 0
        ) {
          const message = handlers.onReview({
            kind: input.kind,
            title: typeof input.title === "string" && input.title.trim() ? clip(input.title, 80) : "Background review",
            brief: input.brief.trim().slice(0, 6000),
          });
          results.push({ type: "tool_result", tool_use_id: block.id, content: message });
        } else {
          results.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: "That tool call could not be run. Continue and answer with what you have.",
            is_error: true,
          });
        }
      }
      if (results.length === 0) break;
      messages.push({ role: "assistant", content: outcome.blocks });
      messages.push({ role: "user", content: results });
      continue;
    }

    break;
  }

  if (stopReason === "refusal" && !text.trim()) {
    const fallback =
      "Ari could not answer this request. Try rephrasing it as a clinical question, without identifying details.";
    text = fallback;
    handlers.onText?.(fallback);
  }

  return {
    text,
    evidence,
    stopReason,
    attempt: req.attempts[attemptIndex],
    variantIndex,
    rounds,
    inputTokens,
    outputTokens,
    cacheReadTokens,
    cacheWriteTokens,
    servedSpeed,
    servedModel,
  };
}

export function attachedLabels(attached: AriSourceId[], connectedNames: string[]): string[] {
  return [...attached.map((id) => ARI_SOURCES[id].label), ...connectedNames];
}
