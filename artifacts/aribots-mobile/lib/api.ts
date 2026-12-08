import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

const TOKEN_KEY = "aribots_jwt_token";
const BASE_URL_KEY = "aribots_base_url";

let cachedToken: string | null = null;
let cachedBaseUrl: string | null = null;

export async function getToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;
  cachedToken = await AsyncStorage.getItem(TOKEN_KEY);
  return cachedToken;
}

export async function setToken(token: string) {
  cachedToken = token;
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

export async function clearToken() {
  cachedToken = null;
  await AsyncStorage.removeItem(TOKEN_KEY);
}

function getBaseUrl(): string {
  if (cachedBaseUrl) return cachedBaseUrl;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) {
    cachedBaseUrl = `https://${domain}`;
    return cachedBaseUrl;
  }
  // The web build is served from the same domain as the API, so relative
  // requests reach it without any build-time configuration.
  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) {
    cachedBaseUrl = window.location.origin;
    return cachedBaseUrl;
  }
  return "";
}

/** Absolute URL for a server path such as a relative `avatarUrl`. */
export function resolveUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (/^(https?:|data:|blob:|file:)/i.test(path)) return path;
  return `${getBaseUrl()}${path.startsWith("/") ? "" : "/"}${path}`;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** True when the server rejected our credentials (as opposed to a network failure). */
export function isAuthError(err: unknown): boolean {
  return err instanceof ApiError && (err.status === 401 || err.status === 403);
}

let unauthorizedHandler: (() => void) | null = null;
/** Registered by the auth provider: called when the server rejects the stored token. */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  unauthorizedHandler = fn;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const token = await getToken();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  return headers;
}

async function errorFrom(res: { status: number; statusText?: string; json: () => Promise<any> }, sentToken: boolean): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  const message =
    (body && (typeof body.message === "string" ? body.message : typeof body.error === "string" ? body.error : "")) ||
    (res.status === 401 ? "Your session has expired. Please sign in again." : res.statusText || `Request failed (${res.status})`);
  // Only a 401 on a request that carried our token means the session is dead.
  if (res.status === 401 && sentToken) unauthorizedHandler?.();
  return new ApiError(message, res.status);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = await getAuthHeaders();
  let res: Response;
  try {
    res = await fetch(`${getBaseUrl()}${path}`, {
      ...options,
      headers: { ...headers, ...(options.headers as Record<string, string> | undefined) },
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }
  if (!res.ok) throw await errorFrom(res, !!headers.Authorization);
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function apiGet<T>(path: string): Promise<T> {
  return request<T>(path);
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "POST", body: body !== undefined ? JSON.stringify(body) : undefined });
}

export function apiPatch<T>(path: string, body?: unknown): Promise<T> {
  return request<T>(path, { method: "PATCH", body: body !== undefined ? JSON.stringify(body) : undefined });
}

// Compatibility helper consumed by the existing Clinical Workflow screens.
export function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  return request<T>(path, options);
}

export interface AriImageAttachment {
  mediaType: string; // image/jpeg | image/png | image/webp | image/gif
  data: string; // base64 (no data: prefix)
}

export interface AriHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AriStreamOptions {
  query: string;
  mode: "ari" | "er";
  capability?: string | null;
  images?: AriImageAttachment[];
  /** Prior turns of this conversation, oldest first. */
  history?: AriHistoryTurn[];
  signal?: AbortSignal;
  onDelta: (text: string) => void;
}

export type AriStreamResult = { status: "done" } | { status: "aborted" } | { status: "error"; message: string };

/**
 * Streams an Ari answer. Always resolves (never throws) so callers can clear
 * their streaming state in one place.
 *
 * The server frames each delta as one SSE event and splits embedded newlines
 * across several `data:` lines, so an event's data lines are joined with "\n".
 */
export async function streamAriChat(opts: AriStreamOptions): Promise<AriStreamResult> {
  const { query, mode, capability, images, history, signal, onDelta } = opts;
  try {
    const { fetch: expoFetch } = await import("expo/fetch");
    const headers = await getAuthHeaders();
    const res = await expoFetch(`${getBaseUrl()}/api/mobile/ari/chat`, {
      method: "POST",
      headers: { ...headers, Accept: "text/event-stream" },
      body: JSON.stringify({
        query,
        mode,
        capability: capability ?? null,
        images: images?.length ? images : undefined,
        history: history?.length ? history.slice(-10) : undefined,
      }),
      signal,
    });

    if (!res.ok) {
      const err = await errorFrom(res as any, !!headers.Authorization);
      return { status: "error", message: err.message };
    }
    if (!res.body) return { status: "error", message: "Ari returned an empty response." };

    const reader = (res.body as any).getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let outcome: AriStreamResult | null = null;

    const handleEvent = (raw: string) => {
      let event = "message";
      const data: string[] = [];
      for (const line of raw.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.startsWith("data: ") ? line.slice(6) : line.slice(5));
      }
      if (event === "done") { outcome = { status: "done" }; return; }
      if (event === "error") {
        let message = "Ari encountered an error.";
        try { const p = JSON.parse(data.join("\n")); if (typeof p?.message === "string") message = p.message; } catch {}
        outcome = { status: "error", message };
        return;
      }
      if (data.length) onDelta(data.join("\n"));
    };

    while (!outcome) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let sep: number;
      while (!outcome && (sep = buffer.indexOf("\n\n")) !== -1) {
        handleEvent(buffer.slice(0, sep));
        buffer = buffer.slice(sep + 2);
      }
    }
    if (outcome) {
      try { await reader.cancel(); } catch {}
      return outcome;
    }
    // The connection closed without the server's `done` event: the answer is
    // incomplete and must not be presented as finished.
    return { status: "error", message: "The connection dropped before Ari finished answering." };
  } catch (err: any) {
    if (signal?.aborted || err?.name === "AbortError") return { status: "aborted" };
    return { status: "error", message: "Can't reach Ari. Check your connection and try again." };
  }
}

// ── Ari voice: speech-to-text ───────────────────────────────────────────────
// Uploads a recorded audio file to the API, which forwards it to ElevenLabs
// Scribe and returns { text }.
export async function transcribeAriAudio(uri: string, mimeType: string): Promise<string> {
  const token = await getToken();
  const form = new FormData();
  if (uri.startsWith("blob:") || uri.startsWith("data:")) {
    // Web: fetch the blob and append it directly
    const blob = await fetch(uri).then(r => r.blob());
    form.append("audio", blob, "speech.webm");
  } else {
    // Native: React Native FormData file descriptor
    form.append("audio", { uri, name: "speech.m4a", type: mimeType } as any);
  }
  const res = await fetch(`${getBaseUrl()}/api/mobile/ari/voice/stt`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    body: form,
  });
  if (!res.ok) throw await errorFrom(res, !!token);
  const data = await res.json();
  return (data.text || "").trim();
}

/** The TTS endpoint rejects longer inputs with 413. */
export const ARI_TTS_MAX_CHARS = 4000;

/** Trim text to the TTS limit, ending on a sentence where possible. */
export function clampForSpeech(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= ARI_TTS_MAX_CHARS) return clean;
  const cut = clean.slice(0, ARI_TTS_MAX_CHARS);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return end > ARI_TTS_MAX_CHARS * 0.6 ? cut.slice(0, end + 1) : cut;
}

/** Free the audio produced by synthesizeAriSpeech (blob URL on web, cache file on native). */
export async function releaseAriSpeech(uri: string): Promise<void> {
  try {
    if (Platform.OS === "web") { URL.revokeObjectURL(uri); return; }
    const FileSystem = await import("expo-file-system/legacy");
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {}
}

export async function synthesizeAriSpeech(text: string): Promise<string> {
  const headers = await getAuthHeaders();
  const res = await fetch(`${getBaseUrl()}/api/mobile/ari/voice/tts`, {
    method: "POST",
    headers,
    body: JSON.stringify({ text: clampForSpeech(text) }),
  });
  if (!res.ok) throw await errorFrom(res, !!headers.Authorization);
  const blob = await res.blob();
  if (Platform.OS === "web") {
    return URL.createObjectURL(blob);
  }
  // Native: expo-audio can't play blob URIs, so persist the MP3 to the app
  // cache and hand back a file:// URI.
  const base64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read audio data."));
    reader.readAsDataURL(blob);
  });
  const FileSystem = await import("expo-file-system/legacy");
  const fileUri = `${FileSystem.cacheDirectory}ari-tts-${Date.now()}.mp3`;
  await FileSystem.writeAsStringAsync(fileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return fileUri;
}
