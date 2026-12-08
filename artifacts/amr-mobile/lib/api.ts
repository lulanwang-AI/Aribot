import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

/**
 * HTTP layer for the Ari AMR mobile app.
 *
 * Sign-in uses the mobile JWT issued by POST /api/mobile/auth/login. The API
 * server accepts that token as a bearer credential on every web API route,
 * which is how this app reaches the stewardship routes under /api/amr.
 */

const TOKEN_KEY = "amr_mobile_jwt";

let cachedToken: string | null | undefined;
let cachedBaseUrl: string | null = null;

export async function getToken(): Promise<string | null> {
  if (cachedToken !== undefined) return cachedToken;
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

export function getBaseUrl(): string {
  if (cachedBaseUrl) return cachedBaseUrl;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) {
    cachedBaseUrl = `https://${domain}`;
    return cachedBaseUrl;
  }
  // The web build is served from the same domain as the API.
  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) {
    cachedBaseUrl = window.location.origin;
    return cachedBaseUrl;
  }
  return "";
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** True for a 4xx answer: the request itself was wrong, so retrying is pointless. */
export function isClientError(error: unknown): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

/**
 * Called when the server rejects the stored token (401). The auth provider
 * registers a handler that signs the clinician out, so an expired session
 * lands on the sign-in screen instead of a wall of failed requests.
 */
let unauthorizedHandler: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

const REQUEST_TIMEOUT_MS = 25_000;

async function authHeaders(): Promise<Record<string, string>> {
  const token = await getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

async function readError(res: Response): Promise<string> {
  try {
    const body = await res.json();
    if (body?.message) return String(body.message);
  } catch {
    // Non-JSON error body: fall through to the status text.
  }
  return res.statusText || `Request failed (${res.status})`;
}

export async function api<T>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<T> {
  const headers = await authHeaders();
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(`${getBaseUrl()}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) throw new Error("The server took too long to answer. Check the connection and try again.");
    throw new Error("Could not reach the server. Check the connection and try again.");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const message = await readError(res);
    if (res.status === 401 && headers.Authorization) {
      unauthorizedHandler?.();
      throw new ApiError(401, "Your session has expired. Sign in again.");
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export interface AriTurn {
  role: "user" | "assistant";
  text: string;
}

export type AriStreamResult =
  | { status: "done" }
  /** The connection closed before the server sent `event: done`. */
  | { status: "interrupted" }
  /** The caller aborted the request. */
  | { status: "aborted" }
  | { status: "error"; message: string };

/**
 * Streams an Ari answer. The server emits SSE `data:` frames with text deltas
 * and finishes with `event: done`. Newlines inside a delta arrive as extra
 * `data:` lines, so consecutive data lines are joined back with "\n".
 *
 * Only `event: done` counts as a complete answer: a stream that simply ends
 * is reported as interrupted so a truncated answer is never shown as whole.
 */
export async function streamAriChat(
  query: string,
  options: { history?: AriTurn[]; signal?: AbortSignal; onDelta: (text: string) => void },
): Promise<AriStreamResult> {
  const { signal, onDelta } = options;
  try {
    const { fetch: expoFetch } = await import("expo/fetch");
    const headers = await authHeaders();
    const history = (options.history ?? []).slice(-10);
    const res = await expoFetch(`${getBaseUrl()}/api/mobile/ari/chat`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(history.length ? { query, mode: "ari", history } : { query, mode: "ari" }),
      signal,
    });
    if (!res.ok || !res.body) {
      if (res.status === 401 && headers.Authorization) {
        unauthorizedHandler?.();
        return { status: "error", message: "Your session has expired. Sign in again." };
      }
      return { status: "error", message: await readError(res as unknown as Response) };
    }

    const reader = (res.body as unknown as ReadableStream<Uint8Array>).getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let eventName = "";
    let dataLines: string[] = [];

    /** Dispatches one complete SSE event; returns a result when it ends the stream. */
    const dispatch = (): AriStreamResult | null => {
      const name = eventName;
      const data = dataLines.join("\n");
      const hadData = dataLines.length > 0;
      eventName = "";
      dataLines = [];
      if (name === "done") return { status: "done" };
      if (name === "error") {
        let message = "Ari is temporarily unavailable.";
        try {
          const parsed = JSON.parse(data);
          if (parsed?.message) message = String(parsed.message);
        } catch {
          // Keep the default message.
        }
        return { status: "error", message };
      }
      if (hadData) onDelta(data);
      return null;
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const raw of lines) {
        const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
        if (line === "") {
          const result = dispatch();
          if (result) {
            reader.cancel().catch(() => {});
            return result;
          }
        } else if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data: ")) {
          dataLines.push(line.slice(6));
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5));
        }
      }
    }
    // The body ended without `event: done`. Deliver what a final unterminated
    // event carried, then report the answer as cut short.
    const tail = dispatch();
    if (tail) return tail;
    return { status: "interrupted" };
  } catch (err) {
    if (signal?.aborted) return { status: "aborted" };
    return { status: "interrupted" };
  }
}
