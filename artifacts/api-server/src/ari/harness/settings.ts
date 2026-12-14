// Model settings for each lane, and the ladder the harness walks down when the
// preferred setup is refused before any output (a model the key cannot use, a
// fast-mode rate limit, an unsupported beta). Chat keeps working at every rung.
//
// These are separate from ARI_MODEL_ID in @workspace/clinical-ai, which the
// other AI surfaces use with sampling parameters the newer models reject.

import type { AriLane } from "../prompt";

export type Effort = "low" | "medium" | "high" | "xhigh" | "max";

export interface ModelAttempt {
  model: string;
  speed?: "fast";
  effort?: Effort;
  /** Ask the API to reroute a declined request instead of failing the turn. */
  fallbacks?: boolean;
  /** The last rung: an older model with the plainest possible request. */
  legacy?: boolean;
}

const DEFAULT_CHAT_MODEL = "claude-opus-5-5";
const DEFAULT_LEGACY_MODEL = "claude-sonnet-4-6";
const FAST_CAPABLE = new Set(["claude-opus-5-5", "claude-fable-5-2", "claude-mythos-5-2"]);
const FALLBACK_CAPABLE = new Set([
  "claude-opus-5-5",
  "claude-opus-5",
  "claude-sonnet-5-5",
  "claude-fable-5-2",
  "claude-fable-5-1",
]);
const EFFORTS: Effort[] = ["low", "medium", "high", "xhigh", "max"];

function env(name: string): string {
  return (process.env[name] || "").trim();
}

function effortFrom(value: string, fallback: Effort): Effort {
  return (EFFORTS as string[]).includes(value) ? (value as Effort) : fallback;
}

export function quickTakeEnabled(): boolean {
  return env("ARI_QUICK_TAKE").toLowerCase() !== "off";
}

export function webToolsEnabled(): boolean {
  return env("ARI_WEB_TOOLS").toLowerCase() !== "off";
}

export function mcpFilterEnabled(): boolean {
  return env("ARI_MCP_FILTER").toLowerCase() !== "off";
}

export interface ConsoleModel {
  id: string;
  speed?: string;
}

/**
 * The attempts for a lane, best first. An env var wins over the Console
 * agent's model, which wins over the built-in default.
 */
export function laneAttempts(lane: AriLane, consoleModel: ConsoleModel | null): ModelAttempt[] {
  const chatModel = env("ARI_CHAT_MODEL") || consoleModel?.id || DEFAULT_CHAT_MODEL;
  const speedSetting = (env("ARI_CHAT_SPEED") || consoleModel?.speed || "fast").toLowerCase();

  let model = chatModel;
  let effort: Effort;
  let wantFast = speedSetting === "fast";
  if (lane === "deep") {
    model = env("ARI_DEEP_MODEL") || chatModel;
    effort = effortFrom(env("ARI_DEEP_EFFORT"), "high");
    // A background review is not latency bound, so it runs at standard speed
    // unless asked otherwise.
    wantFast = env("ARI_DEEP_SPEED").toLowerCase() === "fast";
  } else if (lane === "verified") {
    effort = effortFrom(env("ARI_CHAT_EFFORT"), "medium");
  } else {
    model = env("ARI_QUICK_MODEL") || chatModel;
    effort = effortFrom(env("ARI_QUICK_EFFORT"), "low");
  }

  const fast = wantFast && FAST_CAPABLE.has(model);
  const fallbacks = FALLBACK_CAPABLE.has(model);
  const attempts: ModelAttempt[] = [];
  if (fast) attempts.push({ model, speed: "fast", effort, fallbacks });
  attempts.push({ model, effort, fallbacks });
  if (fallbacks) attempts.push({ model, effort });
  const legacy = env("ARI_LEGACY_MODEL") || DEFAULT_LEGACY_MODEL;
  if (legacy !== model) attempts.push({ model: legacy, legacy: true });
  return attempts;
}

export function maxTokensFor(lane: AriLane): number {
  if (lane === "deep") return 16000;
  if (lane === "verified") return 8000;
  // Thinking is always on for the default model and counts against the limit,
  // so the short lanes still get headroom above their visible length.
  return 2000;
}

// Remember which rung last worked for a lane, so a setup that is refused is
// not retried on every request.
const lastGood = new Map<string, { index: number; at: number }>();
const LAST_GOOD_TTL_MS = 10 * 60 * 1000;

export function startIndexFor(key: string, count: number): number {
  const hit = lastGood.get(key);
  if (!hit || Date.now() - hit.at > LAST_GOOD_TTL_MS) return 0;
  return Math.min(hit.index, count - 1);
}

export function rememberGood(key: string, index: number) {
  lastGood.set(key, { index, at: Date.now() });
}

/** Whether a failed attempt should fall through to the next rung. */
export function shouldStepDown(status: number | undefined): boolean {
  return status === 400 || status === 403 || status === 404 || status === 429 || status === 529;
}
