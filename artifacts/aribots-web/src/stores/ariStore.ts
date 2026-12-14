import { create } from "zustand";
import { persist, type PersistStorage, type StorageValue } from "zustand/middleware";
import type { AriCapabilityId, AriReviewKind } from "@shared/ari/capabilities";
import { logErModeSession } from "@/lib/ariTelemetry";

export type AriMode = "ari" | "er";

export interface AriAttachment {
  type: "image" | "pdf" | "document";
  mediaType: string;
  data: string;
  filename: string;
  sizeBytes?: number;
  pageCount?: number;
  textPreview?: string;
  previewUrl?: string;
}

export interface AriBlock {
  kind: string;
  raw: string;
  data?: unknown;
}

/** One lookup Ari made while answering: a search, a fetch, a record read. */
export interface AriActivity {
  id: string;
  /** Source id from the registry, or the name of a connected system. */
  source: string;
  label: string;
  detail?: string;
  status: "running" | "done" | "failed";
  count?: number;
}

/** What the harness loaded for a turn: the skill, and the sources attached. */
export interface AriTurnMeta {
  lane: string;
  capability: AriCapabilityId | null;
  capabilities: AriCapabilityId[];
  inferred: boolean;
  skills: string[];
  sources: { id: string; label: string; kind: string }[];
  guidelineBodies: string[];
  connected: string[];
  reviews: AriReviewKind[];
  quick: boolean;
}

export type AriCitationStatus = "retrieved" | "earlier" | "unconfirmed";

/** The harness's check of an answer's references against what it retrieved. */
export interface AriEvidence {
  calls: number;
  failed: number;
  citations: { index: number; n: number; status: AriCitationStatus }[];
  degraded: boolean;
}

export type AriMessageStatus = "streaming" | "done" | "stopped" | "error";

export interface AriMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  parsedBlocks?: AriBlock[];
  timestamp: number;
  mode?: AriMode;
  /** "report" marks the finished output of a background review. */
  kind?: "chat" | "report";
  status?: AriMessageStatus;
  error?: string;
  /** The unsourced first answer shown while the sourced one is prepared. */
  quickTake?: string;
  quickDone?: boolean;
  activity?: AriActivity[];
  meta?: AriTurnMeta;
  evidence?: AriEvidence;
  /** Set on a report: the review that produced it. */
  reviewId?: string;
  reviewLabel?: string;
  reviewTitle?: string;
}

export type AriReviewStatus = "running" | "done" | "failed" | "interrupted";

/** A background review: slower, deeper work that runs while the chat stays free. */
export interface AriReviewTask {
  id: string;
  kind: AriReviewKind;
  label: string;
  title: string;
  brief: string;
  status: AriReviewStatus;
  activity: AriActivity[];
  startedAt: number;
  finishedAt?: number;
  /** The report message this review produced, once done. */
  messageId?: string;
  error?: string;
  /** Who started it: the clinician, or Ari during an answer. */
  startedBy: "clinician" | "ari";
}

export interface ModeSwitchEvent {
  from: AriMode;
  to: AriMode;
  at: number;
}

interface ErSessionStart {
  mode: AriMode;
  at: number;
  capabilityAtStart: AriCapabilityId | null;
  messageCountAtStart: number;
}

// One conversation tab. Each tab is its own independent Ari session.
export interface AriTab {
  id: string;
  title: string;
  mode: AriMode;
  // No default capability - when null, Ari auto-infers from the query.
  capability: AriCapabilityId | null;
  additionalCapabilities: AriCapabilityId[];
  attachments: AriAttachment[];
  messages: AriMessage[];
  // Background reviews started from this conversation.
  reviews: AriReviewTask[];
  // In-progress composer draft - kept per-tab so switching tabs preserves
  // unsent text in each.
  draft: string;
  locationProvided: boolean;
  measurementConfirmed: boolean;
  modeHistory: ModeSwitchEvent[];
  sessionStartedAt: number;
  // Bumped every time a message is added or streamed into. Used to sort
  // the History panel so the most recent conversations float to the top.
  updatedAt: number;
  // The project this conversation is filed under, if any.
  projectId?: string | null;
  // Telemetry helper - not persisted across reloads on purpose.
  _erSessionStart?: ErSessionStart;
}

/** A named folder of conversations, shown in the left panel. */
export interface AriProject {
  id: string;
  name: string;
  createdAt: number;
}

interface AriState {
  // Tab management ────────────────────────────────────────────
  tabs: AriTab[];
  activeTabId: string;
  projects: AriProject[];

  // Mirrored from the active tab so existing selectors keep working.
  mode: AriMode;
  capability: AriCapabilityId | null;
  additionalCapabilities: AriCapabilityId[];
  attachments: AriAttachment[];
  messages: AriMessage[];
  reviews: AriReviewTask[];
  draft: string;
  locationProvided: boolean;
  measurementConfirmed: boolean;
  modeHistory: ModeSwitchEvent[];
  sessionStartedAt: number;
  _erSessionStart?: ErSessionStart;

  // Tab actions
  newTab: (options?: { projectId?: string | null }) => string;
  closeTab: (id: string) => void;
  switchTab: (id: string) => void;
  renameTab: (id: string, title: string) => void;
  // History actions - wipe every saved conversation and start a fresh tab.
  clearHistory: () => void;

  // Projects - folders of conversations.
  createProject: (name: string) => string;
  renameProject: (id: string, name: string) => void;
  /** Removes the folder. Its conversations stay, unfiled. */
  deleteProject: (id: string) => void;
  moveTabToProject: (tabId: string, projectId: string | null) => void;

  // Existing actions - operate on the active tab.
  setMode: (mode: AriMode) => void;
  setCapability: (capability: AriCapabilityId | null) => void;
  toggleCapability: (id: AriCapabilityId) => void;
  promoteCapability: (id: AriCapabilityId) => void;
  addAttachment: (attachment: AriAttachment) => void;
  removeAttachment: (filename: string) => void;
  clearAttachments: () => void;
  addMessage: (message: AriMessage) => void;
  appendToLastMessage: (delta: string) => void;
  // Actions addressed to a specific tab. A streamed answer or a background
  // review keeps writing to the conversation it belongs to even after the
  // clinician has switched to another tab.
  addMessageTo: (tabId: string, message: AriMessage) => void;
  updateMessageIn: (
    tabId: string,
    messageId: string,
    updater: (message: AriMessage) => AriMessage
  ) => void;
  removeMessageIn: (tabId: string, messageId: string) => void;
  addReviewTo: (tabId: string, review: AriReviewTask) => void;
  updateReviewIn: (
    tabId: string,
    reviewId: string,
    updater: (review: AriReviewTask) => AriReviewTask
  ) => void;
  removeReviewIn: (tabId: string, reviewId: string) => void;
  setDraft: (text: string) => void;
  setLocationProvided: (v: boolean) => void;
  setMeasurementConfirmed: (v: boolean) => void;
  resetSession: () => void;
}

// Cap on how many past chats are kept in localStorage. 100 strikes a
// balance between long-term recall and keeping the persisted blob small
// enough to load fast on every page open.
const MAX_HISTORY_TABS = 100;
const MAX_PROJECTS = 50;

const PERSIST_KEY = "ari-session";

// One-shot bridge: in earlier builds the store used sessionStorage. When
// users upgrade to v4 we want their in-progress chats to carry over
// instead of being silently dropped. Run before zustand's persist middleware
// reads from localStorage.
function bridgeSessionStorageToLocalStorage(): void {
  if (typeof window === "undefined") return;
  try {
    if (window.localStorage.getItem(PERSIST_KEY)) return; // already migrated
    const legacy = window.sessionStorage.getItem(PERSIST_KEY);
    if (!legacy) return;
    window.localStorage.setItem(PERSIST_KEY, legacy);
    window.sessionStorage.removeItem(PERSIST_KEY);
  } catch {
    // Quota / privacy mode - fail silently, the user just starts fresh.
  }
}
bridgeSessionStorageToLocalStorage();

function makeTabId(): string {
  return `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function createTab(overrides: Partial<AriTab> = {}): AriTab {
  const now = Date.now();
  return {
    id: makeTabId(),
    title: "New chat",
    mode: "ari",
    capability: null,
    additionalCapabilities: [],
    attachments: [],
    messages: [],
    reviews: [],
    draft: "",
    locationProvided: false,
    measurementConfirmed: false,
    modeHistory: [],
    sessionStartedAt: now,
    updatedAt: now,
    ...overrides,
  };
}

// Pull the per-tab fields out of a tab so we can spread them as the
// top-level mirror.
function mirror(tab: AriTab) {
  return {
    mode: tab.mode,
    capability: tab.capability,
    additionalCapabilities: tab.additionalCapabilities,
    attachments: tab.attachments,
    messages: tab.messages,
    reviews: tab.reviews,
    draft: tab.draft,
    locationProvided: tab.locationProvided,
    measurementConfirmed: tab.measurementConfirmed,
    modeHistory: tab.modeHistory,
    sessionStartedAt: tab.sessionStartedAt,
    _erSessionStart: tab._erSessionStart,
  };
}

// Apply an updater to the active tab and return the new tabs array PLUS the
// mirrored top-level fields. If the active tab is missing (defensive), this
// is a no-op.
function applyToActive(
  state: AriState,
  updater: (tab: AriTab) => AriTab
): Partial<AriState> {
  const idx = state.tabs.findIndex((t) => t.id === state.activeTabId);
  if (idx === -1) return {};
  const nextTab = updater(state.tabs[idx]);
  const nextTabs = state.tabs.slice();
  nextTabs[idx] = nextTab;
  return { tabs: nextTabs, ...mirror(nextTab) };
}

// Apply an updater to any tab by id. The top-level mirror is refreshed only
// when that tab is the one on screen.
function applyToTab(
  state: AriState,
  tabId: string,
  updater: (tab: AriTab) => AriTab
): Partial<AriState> {
  const idx = state.tabs.findIndex((t) => t.id === tabId);
  if (idx === -1) return {};
  const nextTab = updater(state.tabs[idx]);
  if (nextTab === state.tabs[idx]) return {};
  const nextTabs = state.tabs.slice();
  nextTabs[idx] = nextTab;
  return tabId === state.activeTabId
    ? { tabs: nextTabs, ...mirror(nextTab) }
    : { tabs: nextTabs };
}

function appendMessage(t: AriTab, message: AriMessage): AriTab {
  const stamped: AriMessage = { ...message, mode: message.mode || t.mode };
  // Auto-name the tab from the first user message.
  const isFirstUserMsg =
    message.role === "user" &&
    t.title === "New chat" &&
    t.messages.every((m) => m.role !== "user");
  return {
    ...t,
    title: isFirstUserMsg ? deriveTitleFromUserMessage(message.content) : t.title,
    messages: [...t.messages, stamped],
    updatedAt: Date.now(),
  };
}

// Work that was in flight when the page closed cannot be resumed: the stream
// it was reading is gone. Say so instead of showing a spinner forever.
function settleInterruptedWork(tab: AriTab): AriTab {
  const messages = (tab.messages || []).map((m) =>
    m.status === "streaming" ? { ...m, status: "stopped" as const, quickDone: true } : m
  );
  const reviews = (tab.reviews || []).map((r) =>
    r.status === "running"
      ? { ...r, status: "interrupted" as const, finishedAt: r.finishedAt ?? Date.now() }
      : r
  );
  return { ...tab, messages, reviews };
}

// Writing the whole conversation list to localStorage on every streamed chunk
// stalls the page during a long answer. Writes are coalesced instead, and
// flushed when the page is hidden or closed so nothing is lost.
const PERSIST_DELAY_MS = 400;

function createCoalescedStorage<S>(): PersistStorage<S> {
  let pending: { name: string; value: StorageValue<S> } | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!pending) return;
    const { name, value } = pending;
    pending = null;
    try {
      window.localStorage.setItem(name, JSON.stringify(value));
    } catch {
      // Quota or privacy mode. The conversation stays in memory.
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") flush();
    });
  }

  return {
    getItem: (name) => {
      try {
        const raw = window.localStorage.getItem(name);
        return raw ? (JSON.parse(raw) as StorageValue<S>) : null;
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      pending = { name, value };
      if (!timer) timer = setTimeout(flush, PERSIST_DELAY_MS);
    },
    removeItem: (name) => {
      pending = null;
      try {
        window.localStorage.removeItem(name);
      } catch {
        // ignore
      }
    },
  };
}

function deriveTitleFromUserMessage(text: string): string {
  const cleaned = text
    .replace(/^\[Also bring perspectives from:[^\]]*\]\s*/i, "")
    .trim();
  if (!cleaned) return "New chat";
  const firstLine = cleaned.split(/\r?\n/)[0];
  return firstLine.length > 32 ? firstLine.slice(0, 32) + "…" : firstLine;
}

interface PersistedAri {
  tabs: AriTab[];
  activeTabId: string;
  projects: AriProject[];
}

const INITIAL_TAB = createTab();
const INITIAL_STATE = {
  tabs: [INITIAL_TAB],
  activeTabId: INITIAL_TAB.id,
  projects: [] as AriProject[],
  ...mirror(INITIAL_TAB),
};

export const useAriStore = create<AriState>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      // ── Tab actions ───────────────────────────────────────────
      newTab: (options) => {
        const state = get();
        const projectId =
          options?.projectId && state.projects.some((p) => p.id === options.projectId)
            ? options.projectId
            : null;
        // Reuse an untouched blank conversation rather than piling up empty
        // ones each time "New chat" is pressed.
        const blank = state.tabs.find(
          (t) =>
            t.messages.length === 0 &&
            !t.draft.trim() &&
            t.reviews.length === 0 &&
            (t.projectId ?? null) === projectId
        );
        if (blank) {
          if (blank.id !== state.activeTabId) {
            set({ activeTabId: blank.id, ...mirror(blank) });
          }
          return blank.id;
        }
        const tab = createTab({ projectId });
        set((s) => ({
          tabs: [...s.tabs, tab],
          activeTabId: tab.id,
          ...mirror(tab),
        }));
        return tab.id;
      },

      closeTab: (id) => {
        const state = get();
        const idx = state.tabs.findIndex((t) => t.id === id);
        if (idx === -1) return;
        // Always keep at least one tab open. If closing the last one,
        // replace it with a fresh blank tab so the chat is never empty.
        let nextTabs = state.tabs.filter((t) => t.id !== id);
        if (nextTabs.length === 0) {
          nextTabs = [createTab()];
        }
        let nextActive = state.activeTabId;
        if (state.activeTabId === id) {
          // Pick the neighbor: try same index, fall back to last.
          const fallback = nextTabs[Math.min(idx, nextTabs.length - 1)];
          nextActive = fallback.id;
        }
        const activeTab =
          nextTabs.find((t) => t.id === nextActive) ?? nextTabs[0];
        set({
          tabs: nextTabs,
          activeTabId: activeTab.id,
          ...mirror(activeTab),
        });
      },

      switchTab: (id) => {
        const state = get();
        const tab = state.tabs.find((t) => t.id === id);
        if (!tab || tab.id === state.activeTabId) return;
        set({ activeTabId: tab.id, ...mirror(tab) });
      },

      renameTab: (id, title) =>
        set((s) => {
          const idx = s.tabs.findIndex((t) => t.id === id);
          if (idx === -1) return s;
          const next = { ...s.tabs[idx], title };
          const nextTabs = s.tabs.slice();
          nextTabs[idx] = next;
          // Mirror only if it's the active tab (title isn't mirrored, but
          // we still want to set tabs).
          return { tabs: nextTabs };
        }),

      clearHistory: () => {
        const fresh = createTab();
        set({
          tabs: [fresh],
          activeTabId: fresh.id,
          ...mirror(fresh),
        });
      },

      // ── Projects ──────────────────────────────────────────────
      createProject: (name) => {
        const clean = name.trim().slice(0, 60) || "Untitled project";
        const project: AriProject = {
          id: `proj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
          name: clean,
          createdAt: Date.now(),
        };
        set((s) => ({ projects: [...s.projects, project].slice(-MAX_PROJECTS) }));
        return project.id;
      },

      renameProject: (id, name) => {
        const clean = name.trim().slice(0, 60);
        if (!clean) return;
        set((s) => ({
          projects: s.projects.map((p) => (p.id === id ? { ...p, name: clean } : p)),
        }));
      },

      deleteProject: (id) =>
        set((s) => ({
          projects: s.projects.filter((p) => p.id !== id),
          tabs: s.tabs.map((t) => (t.projectId === id ? { ...t, projectId: null } : t)),
        })),

      moveTabToProject: (tabId, projectId) =>
        set((s) => {
          if (projectId && !s.projects.some((p) => p.id === projectId)) return s;
          return {
            tabs: s.tabs.map((t) => (t.id === tabId ? { ...t, projectId } : t)),
          };
        }),

      // ── Per-tab actions ───────────────────────────────────────
      setMode: (mode) => {
        const state = get();
        const active = state.tabs.find((t) => t.id === state.activeTabId);
        if (!active || active.mode === mode) return;
        const now = Date.now();
        const event: ModeSwitchEvent = { from: active.mode, to: mode, at: now };
        if (active.mode === "er" && active._erSessionStart) {
          const start = active._erSessionStart;
          logErModeSession({
            capability: start.capabilityAtStart ?? "auto",
            durationMs: now - start.at,
            messageCount: active.messages.length - start.messageCountAtStart,
          });
        }
        const nextEr =
          mode === "er"
            ? {
                mode,
                at: now,
                capabilityAtStart: active.capability,
                messageCountAtStart: active.messages.length,
              }
            : undefined;
        set(
          applyToActive(state, (t) => ({
            ...t,
            mode,
            modeHistory: [...t.modeHistory, event],
            _erSessionStart: nextEr,
            // Switching INTO ER also clears attachments per ER rules.
            attachments: mode === "er" ? [] : t.attachments,
          }))
        );
      },

      setCapability: (capability) =>
        set((s) =>
          applyToActive(s, (t) => ({
            ...t,
            capability,
            additionalCapabilities: t.additionalCapabilities.filter(
              (c) => c !== capability
            ),
            locationProvided: false,
            measurementConfirmed: false,
          }))
        ),

      toggleCapability: (id) =>
        set((s) =>
          applyToActive(s, (t) => {
            // Clicking the current primary clears it - capabilities are all
            // optional and there is no required default.
            if (t.capability === id) {
              if (t.additionalCapabilities.length === 0) {
                return {
                  ...t,
                  capability: null,
                  additionalCapabilities: [],
                  locationProvided: false,
                  measurementConfirmed: false,
                };
              }
              const [nextPrimary, ...rest] = t.additionalCapabilities;
              return {
                ...t,
                capability: nextPrimary,
                additionalCapabilities: rest,
                locationProvided: false,
                measurementConfirmed: false,
              };
            }
            if (t.additionalCapabilities.includes(id)) {
              return {
                ...t,
                additionalCapabilities: t.additionalCapabilities.filter(
                  (c) => c !== id
                ),
              };
            }
            // First capability picked becomes primary; otherwise added as
            // an additional perspective.
            if (t.capability === null) {
              return {
                ...t,
                capability: id,
                locationProvided: false,
                measurementConfirmed: false,
              };
            }
            return {
              ...t,
              additionalCapabilities: [...t.additionalCapabilities, id],
            };
          })
        ),

      promoteCapability: (id) =>
        set((s) =>
          applyToActive(s, (t) => {
            if (t.capability === id) return t;
            if (!t.additionalCapabilities.includes(id)) return t;
            const previousPrimary = t.capability;
            return {
              ...t,
              capability: id,
              additionalCapabilities: [
                ...(previousPrimary ? [previousPrimary] : []),
                ...t.additionalCapabilities.filter((c) => c !== id),
              ],
              locationProvided: false,
              measurementConfirmed: false,
            };
          })
        ),

      addAttachment: (attachment) =>
        set((s) =>
          applyToActive(s, (t) => ({
            ...t,
            attachments: [...t.attachments, attachment],
          }))
        ),

      removeAttachment: (filename) =>
        set((s) =>
          applyToActive(s, (t) => ({
            ...t,
            attachments: t.attachments.filter((a) => a.filename !== filename),
          }))
        ),

      clearAttachments: () =>
        set((s) => applyToActive(s, (t) => ({ ...t, attachments: [] }))),

      addMessage: (message) =>
        set((s) => applyToActive(s, (t) => appendMessage(t, message))),

      addMessageTo: (tabId, message) =>
        set((s) => applyToTab(s, tabId, (t) => appendMessage(t, message))),

      updateMessageIn: (tabId, messageId, updater) =>
        set((s) =>
          applyToTab(s, tabId, (t) => {
            const idx = t.messages.findIndex((m) => m.id === messageId);
            if (idx === -1) return t;
            const next = updater(t.messages[idx]);
            if (next === t.messages[idx]) return t;
            const messages = t.messages.slice();
            messages[idx] = next;
            return { ...t, messages };
          })
        ),

      removeMessageIn: (tabId, messageId) =>
        set((s) =>
          applyToTab(s, tabId, (t) => ({
            ...t,
            messages: t.messages.filter((m) => m.id !== messageId),
          }))
        ),

      addReviewTo: (tabId, review) =>
        set((s) =>
          applyToTab(s, tabId, (t) => ({
            ...t,
            reviews: [...t.reviews, review],
            updatedAt: Date.now(),
          }))
        ),

      updateReviewIn: (tabId, reviewId, updater) =>
        set((s) =>
          applyToTab(s, tabId, (t) => {
            const idx = t.reviews.findIndex((r) => r.id === reviewId);
            if (idx === -1) return t;
            const next = updater(t.reviews[idx]);
            if (next === t.reviews[idx]) return t;
            const reviews = t.reviews.slice();
            reviews[idx] = next;
            return { ...t, reviews };
          })
        ),

      removeReviewIn: (tabId, reviewId) =>
        set((s) =>
          applyToTab(s, tabId, (t) => ({
            ...t,
            reviews: t.reviews.filter((r) => r.id !== reviewId),
          }))
        ),

      // NOTE: We intentionally do NOT bump `updatedAt` on every streaming
      // delta. It would cause `persist` to re-serialize the whole tab list
      // to localStorage on every chunk, which thrashes the main thread
      // during long replies. `addMessage` already bumps `updatedAt` when the
      // assistant message is first created, which is enough granularity for
      // History sorting (chats are still ordered by their start time, and
      // the next user reply will bump it again).
      appendToLastMessage: (delta) =>
        set((s) =>
          applyToActive(s, (t) => {
            if (t.messages.length === 0) return t;
            const last = t.messages[t.messages.length - 1];
            const updated: AriMessage = {
              ...last,
              content: last.content + delta,
            };
            return {
              ...t,
              messages: [...t.messages.slice(0, -1), updated],
            };
          })
        ),

      setDraft: (text) =>
        set((s) => applyToActive(s, (t) => ({ ...t, draft: text }))),

      setLocationProvided: (v) =>
        set((s) =>
          applyToActive(s, (t) => ({ ...t, locationProvided: v }))
        ),
      setMeasurementConfirmed: (v) =>
        set((s) =>
          applyToActive(s, (t) => ({ ...t, measurementConfirmed: v }))
        ),

      resetSession: () =>
        set((s) =>
          applyToActive(s, (t) => ({
            // Wipe conversation but keep tool selection (mode + capabilities).
            ...createTab(),
            id: t.id,
            title: t.title,
            mode: t.mode,
            capability: t.capability,
            additionalCapabilities: t.additionalCapabilities,
            modeHistory: t.modeHistory,
            sessionStartedAt: t.sessionStartedAt,
            projectId: t.projectId ?? null,
          }))
        ),
    }),
    {
      name: "ari-session",
      // v3 → capability is now optional.
      // v4 → chat history persists across browser sessions (localStorage)
      //      and each tab gains an `updatedAt` field for History sorting.
      // v5 → each tab gains `reviews`; messages may carry a quick take, the
      //      lookups made, and the evidence check.
      // v6 → conversations can be filed under a project.
      version: 6,
      storage: createCoalescedStorage<PersistedAri>(),
      // Persist tabs (minus heavy attachment blobs). Cap at MAX_HISTORY_TABS
      // to keep localStorage from ballooning indefinitely. Mirror fields
      // are recomputed on rehydrate so we don't bother storing them.
      partialize: (s) => {
        const sorted = [...s.tabs].sort((a, b) => b.updatedAt - a.updatedAt);
        const kept = sorted.slice(0, MAX_HISTORY_TABS);
        const keptIds = new Set(kept.map((t) => t.id));
        return {
          tabs: kept.map((t) => ({ ...t, attachments: [] })),
          // If the active tab was pruned, fall back to the most recent.
          activeTabId: keptIds.has(s.activeTabId)
            ? s.activeTabId
            : kept[0]?.id || s.activeTabId,
          projects: s.projects,
        };
      },
      migrate: (persisted, fromVersion) => {
        const p = persisted as Partial<AriState> | undefined;
        if (!p?.tabs) return p as any;
        let tabs = p.tabs as any[];
        if (fromVersion < 3) {
          tabs = tabs.map((t: any) => ({
            ...t,
            // Only clear capability for empty tabs - preserve the choice
            // for any tab that already has a conversation in progress so
            // continuing answers stay consistent.
            capability:
              Array.isArray(t.messages) && t.messages.length > 0
                ? t.capability
                : null,
          }));
        }
        if (fromVersion < 4) {
          // Backfill updatedAt from sessionStartedAt (or now) so existing
          // tabs sort sensibly in the History panel.
          tabs = tabs.map((t: any) => ({
            ...t,
            updatedAt: t.updatedAt ?? t.sessionStartedAt ?? Date.now(),
          }));
        }
        if (fromVersion < 5) {
          tabs = tabs.map((t: any) => ({
            ...t,
            reviews: Array.isArray(t.reviews) ? t.reviews : [],
          }));
        }
        return {
          ...p,
          tabs,
          projects: Array.isArray((p as any).projects) ? (p as any).projects : [],
        } as any;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<AriState> | undefined;
        if (!p?.tabs?.length) return current;
        const projects = Array.isArray(p.projects) ? p.projects : [];
        const projectIds = new Set(projects.map((x) => x.id));
        const tabs = p.tabs.map((t) =>
          settleInterruptedWork({
            ...t,
            reviews: Array.isArray(t.reviews) ? t.reviews : [],
            projectId: t.projectId && projectIds.has(t.projectId) ? t.projectId : null,
          })
        );
        const activeTab =
          tabs.find((t) => t.id === p.activeTabId) ?? tabs[0];
        return {
          ...current,
          tabs,
          projects,
          activeTabId: activeTab.id,
          ...mirror(activeTab),
        };
      },
    }
  )
);

// Heuristic: detect whether the user mentioned a location/facility in their
// query. Used only to soften the antibiotic_stewardship gate UI - the backend
// still receives the raw query and applies its own rules.
const LOCATION_HINTS = [
  /\b(hospital|clinic|icu|micu|sicu|ccu|emergency department|\bed\b|\ber\b|ward|floor|unit|facility|center|centre|county)\b/i,
  /\bin [A-Z][a-z]+(?:[\s-][A-Z][a-z]+)*(?:,\s*[A-Z]{2})?\b/,
  /\b\d{5}\b/,
];

export function detectLocationInText(text: string): boolean {
  if (!text) return false;
  return LOCATION_HINTS.some((re) => re.test(text));
}
