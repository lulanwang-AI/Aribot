import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";

/**
 * HTTP layer for the Ari EMR mobile app.
 *
 * The EMR runs below /ari-emr/ on the platform domain and its API lives at
 * /ari-emr/api/*. Sign-in returns a session token that the app sends as a
 * bearer credential; the EMR server honours it exactly like the browser's
 * session cookie.
 */

const TOKEN_KEY = "emr_mobile_session";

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

/** Origin of the platform, without the /ari-emr prefix. */
export function getOrigin(): string {
  if (cachedBaseUrl) return cachedBaseUrl;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain) {
    cachedBaseUrl = `https://${domain}`;
    return cachedBaseUrl;
  }
  if (Platform.OS === "web" && typeof window !== "undefined" && window.location?.origin) {
    cachedBaseUrl = window.location.origin;
    return cachedBaseUrl;
  }
  return "";
}

export const EMR_BASE_PATH = "/ari-emr";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

/** True for a rejected credential: the only errors that end the session. */
export function isAuthError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

/** Query retry policy: one retry for network and 5xx failures, none for 4xx. */
export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
  return failureCount < 1;
}

const REQUEST_TIMEOUT_MS = 15_000;
/** Ari calls wait on a model and legitimately take longer. */
const SLOW_REQUEST_TIMEOUT_MS = 60_000;

let onUnauthorized: (() => void) | null = null;

/** Registered by the auth provider: called when the server rejects a token it was sent. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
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

/** Calls the EMR API. `path` is the EMR's own route, e.g. "/api/patients". */
export async function api<T>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown; timeoutMs?: number } = {},
): Promise<T> {
  const token = await getToken();
  const headers: Record<string, string> = { Accept: "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const timeoutMs = init.timeoutMs ?? (path.startsWith("/api/ari/") && init.method === "POST" ? SLOW_REQUEST_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(`${getOrigin()}${EMR_BASE_PATH}${path}`, {
      method: init.method ?? "GET",
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) throw new ApiError(0, "The server took too long to respond. Check your connection and try again.");
    throw new ApiError(0, err instanceof Error && err.message ? `Could not reach the server (${err.message}).` : "Could not reach the server.");
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const message = await readError(res);
    // A 401 on a request that carried a token means the session ended (the
    // demo session lasts 8 hours). The sign-in call itself sends no token.
    if (res.status === 401 && token && path !== "/api/auth/logout") {
      onUnauthorized?.();
      throw new ApiError(401, "Your session has expired. Sign in again.");
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
