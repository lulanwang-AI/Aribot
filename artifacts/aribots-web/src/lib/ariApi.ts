import type {
  AriCapabilityId,
  AriProduct,
  AriReviewKind,
} from "@shared/ari/capabilities";
import type { AriAttachment } from "@/stores/ariStore";

export interface AriHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AriChatRequest {
  mode: "ari" | "er";
  // Optional - when omitted/null, Ari auto-infers a capability from the query.
  capability?: AriCapabilityId | null;
  // Further capabilities the clinician pinned. Their skills and sources load
  // alongside the primary one.
  additionalCapabilities?: AriCapabilityId[];
  // Which product's capability set to infer from when none is chosen.
  product?: AriProduct;
  query: string;
  attachments?: AriAttachment[];
  // Earlier turns of this conversation, oldest first. The server keeps no
  // conversation state.
  history?: AriHistoryTurn[];
}

export interface AriReviewRequest {
  kind: AriReviewKind;
  title: string;
  brief: string;
  capability?: AriCapabilityId | null;
  product?: AriProduct;
  history?: AriHistoryTurn[];
}

/** What the server reports about this clinician's harness. */
export interface AriContext {
  connected: string[];
  quickTake: boolean;
  guidelineSearch: boolean;
  promptSource: "console" | "bundled";
  agentVersion: number | null;
}

export interface AriStreamCallbacks {
  /** A text delta of the answer itself. */
  onProgress: (deltaText: string) => void;
  /**
   * Any other named event: `meta`, `quick`, `quick_done`, `activity`,
   * `review`, `evidence`. `data` is the parsed JSON payload.
   */
  onEvent?: (name: string, data: any) => void;
  onError?: (message: string) => void;
  onDone?: () => void;
  signal?: AbortSignal;
}

/** This client understands the harness's event stream. */
const CLIENT_PROTOCOL = 2;

/**
 * POST a JSON body and read the Server-Sent Events reply.
 *
 * The protocol matches artifacts/api-server/src/ari/routes.ts:
 *   - An unnamed event is a text delta of the answer. A delta that spans lines
 *     arrives as several `data:` lines, re-joined here with `\n`. Successive
 *     deltas concatenate with no separator.
 *   - Named events carry one JSON object: what the harness loaded (`meta`),
 *     the quick take (`quick`, `quick_done`), each lookup (`activity`), a
 *     background review Ari started (`review`), and the citation check
 *     (`evidence`).
 *   - `done` ends the turn. `error` carries `{ "message": "..." }`.
 *   - Lines starting with `:` are keep-alive comments and are ignored.
 */
async function streamAri(
  path: string,
  payload: unknown,
  cb: AriStreamCallbacks
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify(payload),
      signal: cb.signal,
    });
  } catch (err: any) {
    // Aborted before the response started - silent, matches the in-stream
    // abort handling below.
    if (err?.name === "AbortError") return;
    cb.onError?.(err?.message || "Ari request failed before sending.");
    return;
  }

  if (!res.ok) {
    let message = `Ari request failed (${res.status}).`;
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
    } catch {
      // ignore parse error
    }
    cb.onError?.(message);
    return;
  }

  const body = res.body;
  if (!body) {
    cb.onError?.("Ari response had no body.");
    return;
  }

  const reader = body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // SSE events are terminated by a blank line (\n\n).
      let sepIndex: number;
      while ((sepIndex = buffer.indexOf("\n\n")) !== -1) {
        const rawEvent = buffer.slice(0, sepIndex);
        buffer = buffer.slice(sepIndex + 2);

        let eventName = "message";
        const dataLines: string[] = [];
        for (const line of rawEvent.split("\n")) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            // Strip a single optional leading space after `data:`.
            dataLines.push(line.slice(5).replace(/^ /, ""));
          }
          // Ignore other fields (id:, retry:, comments).
        }

        // A keep-alive comment has no data and no event name.
        if (dataLines.length === 0 && eventName === "message") continue;

        const data = dataLines.join("\n");

        if (eventName === "done") {
          cb.onDone?.();
          return;
        }
        if (eventName === "error") {
          let msg = "Ari is temporarily unavailable. Please try again.";
          try {
            const parsed = JSON.parse(data);
            if (parsed?.message) msg = parsed.message;
          } catch {
            // keep default
          }
          cb.onError?.(msg);
          return;
        }
        if (eventName === "message") {
          // A text delta. Forward verbatim.
          if (data.length > 0) cb.onProgress(data);
          continue;
        }
        if (cb.onEvent) {
          let parsed: any = null;
          try {
            parsed = data ? JSON.parse(data) : {};
          } catch {
            // An event this client cannot read is skipped, not fatal.
            continue;
          }
          cb.onEvent(eventName, parsed);
        }
      }
    }
    // Stream ended without an explicit `done` event - treat as completion.
    cb.onDone?.();
  } catch (err: any) {
    if (err?.name === "AbortError") {
      // Aborted by caller; do not surface as an error.
      return;
    }
    cb.onError?.(err?.message || "Ari stream interrupted.");
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // ignore
    }
  }
}

/** Send a chat turn and stream the answer. */
export function sendAriMessage(
  payload: AriChatRequest,
  cb: AriStreamCallbacks
): Promise<void> {
  return streamAri(
    "/api/ari/chat",
    { ...payload, clientProtocol: CLIENT_PROTOCOL },
    cb
  );
}

/**
 * Start a background review and stream its report. The caller holds the
 * connection; the chat itself stays free for further questions.
 */
export function streamAriReview(
  payload: AriReviewRequest,
  cb: AriStreamCallbacks
): Promise<void> {
  return streamAri("/api/ari/review", payload, cb);
}

/** Which systems are connected and which harness features are switched on. */
export async function fetchAriContext(): Promise<AriContext> {
  const r = await fetch("/api/ari/context", { credentials: "include" });
  if (!r.ok) throw new Error(`Ari context unavailable (${r.status}).`);
  const json = await r.json();
  return {
    connected: Array.isArray(json?.connected) ? json.connected : [],
    quickTake: json?.quickTake !== false,
    guidelineSearch: json?.guidelineSearch !== false,
    promptSource: json?.promptSource === "console" ? "console" : "bundled",
    agentVersion: typeof json?.agentVersion === "number" ? json.agentVersion : null,
  };
}

/**
 * Upload a file to /api/ari/upload and return the attachment metadata returned
 * by the server (mime-sniffed, base64-encoded, PDF text-extracted).
 *
 * Uploads happen one at a time at the call site so the UI can show per-file
 * progress without juggling parallel requests.
 */
export async function uploadAriFile(file: File): Promise<AriAttachment> {
  const fd = new FormData();
  fd.append("file", file);
  const r = await fetch("/api/ari/upload", {
    method: "POST",
    body: fd,
    credentials: "include",
  });
  if (!r.ok) {
    const body = await r.json().catch(() => ({}));
    throw new Error(body?.message || `Upload failed (${r.status}).`);
  }
  const json = await r.json();
  const previewUrl =
    json.type === "image" ? URL.createObjectURL(file) : undefined;
  return {
    type: json.type,
    mediaType: json.mediaType,
    data: json.data,
    filename: json.filename,
    sizeBytes: json.sizeBytes,
    pageCount: json.pageCount,
    textPreview: json.textPreview,
    previewUrl,
  };
}

/**
 * Read a File and return base64 data + media type for use as an Ari attachment.
 *
 * Used as a fallback when the upload endpoint is not reachable (e.g. dev
 * scripts). Production callers should prefer uploadAriFile so the server can
 * mime-sniff and PDF-parse.
 */
export async function fileToAttachment(file: File): Promise<AriAttachment> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  // Chunked base64 to avoid call-stack issues on large PDFs.
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const chunk = bytes.subarray(i, i + CHUNK);
    binary += String.fromCharCode.apply(null, Array.from(chunk) as number[]);
  }
  const data = btoa(binary);

  const mediaType = file.type || "application/octet-stream";
  const isImage = mediaType.startsWith("image/");
  const isPdf = mediaType === "application/pdf";
  const type: AriAttachment["type"] = isImage
    ? "image"
    : isPdf
      ? "pdf"
      : "document";

  const previewUrl = isImage ? URL.createObjectURL(file) : undefined;

  return {
    type,
    mediaType,
    data,
    filename: file.name,
    previewUrl,
  };
}
