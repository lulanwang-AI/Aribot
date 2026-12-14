// The client half of the Ari harness.
//
// A chat turn and a background review are both long-lived streams. They are
// driven from here, at module level, rather than from a component, so that an
// answer keeps arriving in the conversation it belongs to when the clinician
// switches tab, and a review keeps running while they ask the next question or
// move to another page of the app.

import { create } from "zustand";
import {
  ARI_REVIEWS,
  getCapability,
  isActiveCapability,
  isReviewKind,
  productOf,
  type AriCapabilityId,
  type AriProduct,
  type AriReviewKind,
} from "@shared/ari/capabilities";
import { parseAriStream, extractProseOnly } from "@shared/ari/blocks";
import {
  sendAriMessage,
  streamAriReview,
  type AriHistoryTurn,
} from "@/lib/ariApi";
import {
  useAriStore,
  type AriActivity,
  type AriEvidence,
  type AriMessage,
  type AriReviewTask,
  type AriTab,
  type AriTurnMeta,
} from "@/stores/ariStore";

/** Reviews are slow and use the most capable settings; three at once is plenty. */
export const MAX_RUNNING_REVIEWS = 3;

const FLUSH_MS = 60;
const HISTORY_MESSAGES = 16;

interface AriRuntimeState {
  /** Conversations with an answer in flight: tab id to assistant message id. */
  streams: Record<string, string>;
  /** Ids of reviews whose stream this page is holding. */
  liveReviews: string[];
}

/** In-flight work. Not persisted: a stream does not survive a reload. */
export const useAriRuntime = create<AriRuntimeState>(() => ({
  streams: {},
  liveReviews: [],
}));

const chatControllers = new Map<string, AbortController>();
const reviewControllers = new Map<string, AbortController>();
/** Which conversation each live review belongs to. */
const reviewTabs = new Map<string, string>();

// Clearing a conversation, closing it, or switching mode removes the message
// or review a stream was feeding. Stop that stream instead of letting it run
// on with nowhere to write.
useAriStore.subscribe((state) => {
  if (chatControllers.size === 0 && reviewControllers.size === 0) return;
  const streams = useAriRuntime.getState().streams;
  chatControllers.forEach((controller, tabId) => {
    const tab = state.tabs.find((t) => t.id === tabId);
    const messageId = streams[tabId];
    if (!tab || (messageId && !tab.messages.some((m) => m.id === messageId))) {
      controller.abort();
    }
  });
  reviewControllers.forEach((controller, reviewId) => {
    const tab = state.tabs.find((t) => t.id === reviewTabs.get(reviewId));
    if (!tab || !tab.reviews.some((r) => r.id === reviewId)) controller.abort();
  });
});

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function findTab(tabId: string): AriTab | undefined {
  return useAriStore.getState().tabs.find((t) => t.id === tabId);
}

function inProduct(id: AriCapabilityId | null | undefined, product: AriProduct): id is AriCapabilityId {
  return !!id && isActiveCapability(id) && productOf(id) === product;
}

/**
 * The conversation so far, as the server wants it. A finished review is part
 * of the conversation: later questions can refer to what it found.
 */
export function buildHistory(messages: AriMessage[]): AriHistoryTurn[] {
  const turns: AriHistoryTurn[] = [];
  for (const m of messages) {
    if (m.role === "user") {
      if (m.content.trim()) turns.push({ role: "user", text: m.content });
      continue;
    }
    if (m.status === "streaming") continue;
    // A turn whose sourced answer never arrived still showed the quick take.
    const body = m.content.trim() || (m.quickTake || "").trim();
    if (!body) continue;
    const text =
      m.kind === "report"
        ? `Background review report (${m.reviewLabel || "review"}: ${m.reviewTitle || ""})\n\n${body}`
        : body;
    turns.push({ role: "assistant", text: text.slice(0, 60000) });
  }
  return turns.slice(-HISTORY_MESSAGES);
}

function applyActivity(list: AriActivity[] | undefined, event: any): AriActivity[] {
  const current = list || [];
  if (!event || typeof event.id !== "string") return current;
  const next: AriActivity = {
    id: event.id,
    source: String(event.source || "source"),
    label: String(event.label || "Working"),
    detail: typeof event.detail === "string" && event.detail ? event.detail : undefined,
    status: event.phase === "end" ? (event.ok === false ? "failed" : "done") : "running",
    count: typeof event.count === "number" ? event.count : undefined,
  };
  const idx = current.findIndex((a) => a.id === next.id);
  if (idx === -1) return [...current, next];
  const merged = { ...current[idx], ...next, detail: next.detail || current[idx].detail };
  const copy = current.slice();
  copy[idx] = merged;
  return copy;
}

/** Lookups still marked as running when a stream ends did not finish. */
function settleActivity(list: AriActivity[] | undefined): AriActivity[] | undefined {
  if (!list) return list;
  return list.map((a) => (a.status === "running" ? { ...a, status: "failed" as const } : a));
}

function readMeta(data: any): AriTurnMeta {
  const ids = (Array.isArray(data?.capabilities) ? data.capabilities : []).filter(
    (c: unknown): c is AriCapabilityId => typeof c === "string" && isActiveCapability(c)
  );
  return {
    lane: String(data?.lane || "verified"),
    capability: ids[0] || null,
    capabilities: ids,
    inferred: data?.inferred === true,
    skills: Array.isArray(data?.skills) ? data.skills.map(String) : [],
    sources: Array.isArray(data?.sources)
      ? data.sources.map((s: any) => ({
          id: String(s?.id || ""),
          label: String(s?.label || s?.id || ""),
          kind: String(s?.kind || ""),
        }))
      : [],
    guidelineBodies: Array.isArray(data?.guidelineBodies) ? data.guidelineBodies.map(String) : [],
    connected: Array.isArray(data?.connected) ? data.connected.map(String) : [],
    reviews: (Array.isArray(data?.reviews) ? data.reviews : []).filter(
      (k: unknown): k is AriReviewKind => typeof k === "string" && isReviewKind(k)
    ),
    quick: data?.quick === true,
  };
}

function readEvidence(data: any): AriEvidence {
  return {
    calls: Number(data?.calls) || 0,
    failed: Number(data?.failed) || 0,
    citations: Array.isArray(data?.citations)
      ? data.citations.map((c: any) => ({
          index: Number(c?.index) || 0,
          n: Number(c?.n) || 0,
          status:
            c?.status === "retrieved" || c?.status === "earlier" ? c.status : "unconfirmed",
        }))
      : [],
    degraded: data?.degraded === true,
  };
}

// ── Chat turns ─────────────────────────────────────────────────────────────

export interface SendOptions {
  product: AriProduct;
  /** Send this text instead of the composer draft (a follow-up chip). */
  text?: string;
}

/** True when the conversation has an answer in flight. */
export function isStreaming(tabId: string): boolean {
  return chatControllers.has(tabId);
}

/**
 * Send the active conversation's draft (or `text`) as the next question.
 * Returns false when there was nothing to send or an answer is still arriving.
 */
export function sendChatTurn(options: SendOptions): boolean {
  const store = useAriStore.getState();
  const tab = store.tabs.find((t) => t.id === store.activeTabId);
  if (!tab) return false;
  if (chatControllers.has(tab.id)) return false;

  const fromDraft = options.text === undefined;
  const trimmed = (fromDraft ? tab.draft : options.text || "").trim();
  if (!trimmed) return false;

  const now = Date.now();
  const history = buildHistory(tab.messages);
  const attachments = fromDraft
    ? tab.attachments.map((a) => ({
        type: a.type,
        mediaType: a.mediaType,
        data: a.data,
        filename: a.filename,
      }))
    : [];

  store.addMessageTo(tab.id, {
    id: newId("u"),
    role: "user",
    content: trimmed,
    timestamp: now,
    mode: tab.mode,
  });
  const assistantId = newId("a");
  store.addMessageTo(tab.id, {
    id: assistantId,
    role: "assistant",
    content: "",
    timestamp: now,
    mode: tab.mode,
    kind: "chat",
    status: "streaming",
  });
  if (fromDraft) {
    store.setDraft("");
    store.clearAttachments();
  }

  runTurn({
    tabId: tab.id,
    assistantId,
    product: options.product,
    mode: tab.mode,
    capability: tab.capability,
    additional: tab.additionalCapabilities,
    query: trimmed,
    attachments,
    history,
  });
  return true;
}

/** Ask the same question again after an answer failed or was stopped. */
export function retryChatTurn(tabId: string, assistantId: string, product: AriProduct): boolean {
  if (chatControllers.has(tabId)) return false;
  const tab = findTab(tabId);
  if (!tab) return false;
  const idx = tab.messages.findIndex((m) => m.id === assistantId);
  if (idx < 1) return false;
  const question = tab.messages[idx - 1];
  if (question.role !== "user") return false;

  const history = buildHistory(tab.messages.slice(0, idx - 1));
  useAriStore.getState().updateMessageIn(tabId, assistantId, (m) => ({
    id: m.id,
    role: "assistant",
    content: "",
    timestamp: Date.now(),
    mode: m.mode,
    kind: "chat",
    status: "streaming",
  }));
  runTurn({
    tabId,
    assistantId,
    product,
    mode: tab.messages[idx].mode || tab.mode,
    capability: tab.capability,
    additional: tab.additionalCapabilities,
    query: question.content,
    attachments: [],
    history,
  });
  return true;
}

export function stopChatTurn(tabId: string): void {
  chatControllers.get(tabId)?.abort();
}

interface TurnArgs {
  tabId: string;
  assistantId: string;
  product: AriProduct;
  mode: "ari" | "er";
  capability: AriCapabilityId | null;
  additional: AriCapabilityId[];
  query: string;
  attachments: { type: "image" | "pdf" | "document"; mediaType: string; data: string; filename: string }[];
  history: AriHistoryTurn[];
}

function runTurn(args: TurnArgs): void {
  const { tabId, assistantId, product } = args;
  const controller = new AbortController();
  chatControllers.set(tabId, controller);
  useAriRuntime.setState((s) => ({ streams: { ...s.streams, [tabId]: assistantId } }));

  const update = (updater: (m: AriMessage) => AriMessage) =>
    useAriStore.getState().updateMessageIn(tabId, assistantId, updater);

  // Text arrives in small pieces. Coalescing them keeps the page responsive
  // through a long answer.
  let pendingText = "";
  let pendingQuick = "";
  let timer: ReturnType<typeof setTimeout> | null = null;
  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pendingText && !pendingQuick) return;
    const text = pendingText;
    const quick = pendingQuick;
    pendingText = "";
    pendingQuick = "";
    const tab = findTab(tabId);
    if (!tab || !tab.messages.some((m) => m.id === assistantId)) {
      // The conversation was cleared or closed. Nothing is left to write to.
      controller.abort();
      return;
    }
    update((m) => ({
      ...m,
      content: text ? m.content + text : m.content,
      quickTake: quick ? (m.quickTake || "") + quick : m.quickTake,
    }));
  };
  const schedule = () => {
    if (!timer) timer = setTimeout(flush, FLUSH_MS);
  };

  // ER mode answers from the model alone: no skills, no sources.
  const isEr = args.mode === "er";
  const capability = !isEr && inProduct(args.capability, product) ? args.capability : null;
  const additional = isEr
    ? []
    : args.additional.filter((id) => inProduct(id, product) && id !== capability).slice(0, 4);

  let failed: string | null = null;

  sendAriMessage(
    {
      mode: args.mode,
      capability,
      additionalCapabilities: additional.length > 0 ? additional : undefined,
      product,
      query: args.query,
      attachments: args.attachments.length > 0 ? args.attachments : undefined,
      history: args.history.length > 0 ? args.history : undefined,
    },
    {
      signal: controller.signal,
      onProgress: (delta) => {
        pendingText += delta;
        schedule();
      },
      onEvent: (name, data) => {
        if (name === "quick") {
          if (typeof data?.delta === "string") {
            pendingQuick += data.delta;
            schedule();
          }
          return;
        }
        flush();
        if (name === "meta") {
          const meta = readMeta(data);
          update((m) => ({ ...m, meta, quickDone: meta.quick ? m.quickDone : true }));
        } else if (name === "quick_done") {
          update((m) => ({ ...m, quickDone: true }));
        } else if (name === "activity") {
          update((m) => ({ ...m, activity: applyActivity(m.activity, data) }));
        } else if (name === "evidence") {
          const evidence = readEvidence(data);
          update((m) => ({ ...m, evidence }));
        } else if (name === "review") {
          // Ari judged the question to need more than a chat answer and
          // started a review. It runs alongside the conversation.
          if (isReviewKind(String(data?.kind)) && typeof data?.brief === "string") {
            startReview(tabId, {
              kind: data.kind,
              title: String(data.title || args.query).slice(0, 120),
              brief: data.brief,
              product,
              capability,
              startedBy: "ari",
            });
          }
        }
      },
      onError: (message) => {
        failed = message;
      },
    }
  ).finally(() => {
    flush();
    const stopped = controller.signal.aborted;
    update((m) => ({
      ...m,
      status: failed ? "error" : stopped ? "stopped" : "done",
      error: failed || undefined,
      quickDone: true,
      activity: settleActivity(m.activity),
    }));
    if (chatControllers.get(tabId) === controller) chatControllers.delete(tabId);
    useAriRuntime.setState((s) => {
      if (s.streams[tabId] !== assistantId) return s;
      const streams = { ...s.streams };
      delete streams[tabId];
      return { streams };
    });
  });
}

// ── Background reviews ─────────────────────────────────────────────────────

export interface StartReviewArgs {
  kind: AriReviewKind;
  title: string;
  brief: string;
  product: AriProduct;
  capability?: AriCapabilityId | null;
  startedBy?: "clinician" | "ari";
}

export type StartReviewResult = { ok: true; id: string } | { ok: false; reason: string };

export function startReview(tabId: string, args: StartReviewArgs): StartReviewResult {
  const tab = findTab(tabId);
  if (!tab) return { ok: false, reason: "That conversation is no longer open." };
  if (reviewControllers.size >= MAX_RUNNING_REVIEWS) {
    return {
      ok: false,
      reason: `${MAX_RUNNING_REVIEWS} reviews are already running. Start another when one finishes.`,
    };
  }
  const brief = args.brief.trim().slice(0, 8000);
  const title = (args.title.trim() || brief).replace(/\s+/g, " ").slice(0, 120);
  if (!brief) return { ok: false, reason: "A review needs a question or case to work on." };

  const id = newId("rev");
  const review: AriReviewTask = {
    id,
    kind: args.kind,
    label: ARI_REVIEWS[args.kind].label,
    title,
    brief,
    status: "running",
    activity: [],
    startedAt: Date.now(),
    startedBy: args.startedBy || "clinician",
  };
  const store = useAriStore.getState();
  const history = buildHistory(tab.messages.filter((m) => m.status !== "streaming"));
  store.addReviewTo(tabId, review);

  const controller = new AbortController();
  reviewControllers.set(id, controller);
  reviewTabs.set(id, tabId);
  useAriRuntime.setState((s) => ({ liveReviews: [...s.liveReviews, id] }));

  const updateReview = (updater: (r: AriReviewTask) => AriReviewTask) =>
    useAriStore.getState().updateReviewIn(tabId, id, updater);

  const capability = inProduct(args.capability, args.product) ? args.capability : null;
  let text = "";
  let evidence: AriEvidence | undefined;
  let failed: string | null = null;

  streamAriReview(
    {
      kind: args.kind,
      title,
      brief,
      capability,
      product: args.product,
      history: history.length > 0 ? history : undefined,
    },
    {
      signal: controller.signal,
      onProgress: (delta) => {
        text += delta;
      },
      onEvent: (name, data) => {
        if (name === "activity") {
          updateReview((r) => ({ ...r, activity: applyActivity(r.activity, data) }));
        } else if (name === "evidence") {
          evidence = readEvidence(data);
        }
      },
      onError: (message) => {
        failed = message;
      },
    }
  ).finally(() => {
    reviewControllers.delete(id);
    reviewTabs.delete(id);
    useAriRuntime.setState((s) => ({ liveReviews: s.liveReviews.filter((r) => r !== id) }));

    const stillThere = findTab(tabId)?.reviews.some((r) => r.id === id);
    if (!stillThere) return;
    const cancelled = controller.signal.aborted;
    const finishedAt = Date.now();

    if (failed || cancelled || !text.trim()) {
      updateReview((r) => ({
        ...r,
        status: cancelled && !failed ? "interrupted" : "failed",
        error: failed || (cancelled ? "Cancelled." : "The review returned nothing."),
        finishedAt,
        activity: settleActivity(r.activity) || [],
      }));
      return;
    }

    // The finished report joins the conversation, so later questions can
    // build on it.
    const messageId = newId("r");
    const current = findTab(tabId)?.reviews.find((r) => r.id === id);
    useAriStore.getState().addMessageTo(tabId, {
      id: messageId,
      role: "assistant",
      content: text,
      timestamp: finishedAt,
      mode: "ari",
      kind: "report",
      status: "done",
      quickDone: true,
      activity: settleActivity(current?.activity),
      evidence,
      reviewId: id,
      reviewLabel: review.label,
      reviewTitle: title,
    });
    updateReview((r) => ({
      ...r,
      status: "done",
      finishedAt,
      messageId,
      activity: settleActivity(r.activity) || [],
    }));
  });

  return { ok: true, id };
}

export function cancelReview(reviewId: string): void {
  reviewControllers.get(reviewId)?.abort();
}

export function dismissReview(tabId: string, reviewId: string): void {
  reviewControllers.get(reviewId)?.abort();
  useAriStore.getState().removeReviewIn(tabId, reviewId);
}

/**
 * The brief for a review of an answer already on screen: the question, and
 * enough of the answer for the review to check and extend it.
 */
export function briefFromAnswer(question: string, answer: string): string {
  const prose = extractProseOnly(parseAriStream(answer)).slice(0, 5000);
  const parts = [`Clinician's question:\n${question.trim()}`];
  if (prose) {
    parts.push(
      `The answer already given in the conversation (check it, then go deeper than it did):\n${prose}`
    );
  }
  return parts.join("\n\n").slice(0, 8000);
}

/** Names of the skills a set of capabilities loads, for display. */
export function skillNames(ids: AriCapabilityId[]): string[] {
  return ids.map((id) => getCapability(id).displayName);
}
