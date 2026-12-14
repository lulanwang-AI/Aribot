// Adds up what one streamed request cost in tokens.
//
// A request that runs server-side tools samples the model several times, and
// each pass re-reads the prompt plus every tool result so far. The opening
// event only reports the first pass. The closing event reports the running
// total, with a per-pass breakdown, so the closing figures are the ones to
// bill from. Each field takes the largest figure seen, which stays right
// whether an API version reports totals, a breakdown, or both.

export interface RoundUsage {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  /** Model passes inside the request. 1 when no server-side tool ran. */
  iterations: number;
  /** Billed web searches and page fetches made by the API's own tools. */
  webSearches: number;
  webFetches: number;
}

export function emptyUsage(): RoundUsage {
  return {
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheWriteTokens: 0,
    iterations: 0,
    webSearches: 0,
    webFetches: 0,
  };
}

function count(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

/** Folds the usage block of a message_start or message_delta event into the total. */
export function foldUsage(total: RoundUsage, usage: any): RoundUsage {
  if (!usage || typeof usage !== "object") return total;
  const next = { ...total };
  next.inputTokens = Math.max(next.inputTokens, count(usage.input_tokens));
  next.outputTokens = Math.max(next.outputTokens, count(usage.output_tokens));
  next.cacheReadTokens = Math.max(next.cacheReadTokens, count(usage.cache_read_input_tokens));
  next.cacheWriteTokens = Math.max(next.cacheWriteTokens, count(usage.cache_creation_input_tokens));
  next.webSearches = Math.max(next.webSearches, count(usage.server_tool_use?.web_search_requests));
  next.webFetches = Math.max(next.webFetches, count(usage.server_tool_use?.web_fetch_requests));

  // Passes by a different model (an advisor) are priced apart, so they stay out.
  const passes = Array.isArray(usage.iterations)
    ? usage.iterations.filter((it: any) => it && (it.type === "message" || it.type === "compaction"))
    : [];
  if (passes.length > 0) {
    const sum = (key: string) => passes.reduce((n: number, it: any) => n + count(it[key]), 0);
    next.inputTokens = Math.max(next.inputTokens, sum("input_tokens"));
    next.outputTokens = Math.max(next.outputTokens, sum("output_tokens"));
    next.cacheReadTokens = Math.max(next.cacheReadTokens, sum("cache_read_input_tokens"));
    next.cacheWriteTokens = Math.max(next.cacheWriteTokens, sum("cache_creation_input_tokens"));
    next.iterations = Math.max(next.iterations, passes.length);
  }
  if (next.iterations === 0) next.iterations = 1;
  return next;
}

export function addUsage(a: RoundUsage, b: RoundUsage): RoundUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
    iterations: a.iterations + b.iterations,
    webSearches: a.webSearches + b.webSearches,
    webFetches: a.webFetches + b.webFetches,
  };
}
