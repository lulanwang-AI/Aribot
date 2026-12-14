import { Router } from "express";
import { ZodError } from "zod";
import { getAriAgentConfig } from "./agentSync";
import { AriRequestSchema, AriReviewSchema } from "./schema";
import {
  attachmentBlocks,
  laneStats,
  normaliseHistory,
  runChatTurn,
  runReview,
  type TurnSink,
} from "./harness";
import { quickTakeEnabled, webToolsEnabled } from "./harness/settings";
import {
  buildClinicianPromptAddendum,
  onboardingSchema,
  requireAriClinician,
} from "./license";
import { ariAudit } from "./audit";
import { detectPhi, PHI_REJECTION_MESSAGE } from "./phi";
import { getMemoryStore } from "./memory";
import { ariUploadRouter } from "./upload";
import { ariVoiceRouter } from "./voice";
import { storage } from "../storage";
import { parseAriStream } from "./blocks";
import {
  CAPABILITY_REJECTION_MESSAGE,
  isActiveCapability,
} from "./capabilities";
import { resolveAuthenticatedUser } from "../auth-setup";
import { mcpServersForOwner } from "../connectors/ari";

const router = Router();

// --- Onboarding (does NOT require completed onboarding, but does require login)
router.post("/onboarding", async (req, res) => {
  const authenticatedUser = await resolveAuthenticatedUser(req);
  if (!authenticatedUser) {
    res.status(401).json({ message: "Sign in required." });
    return;
  }
  const parsed = onboardingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid onboarding payload",
      issues: (parsed.error as ZodError).flatten(),
    });
  }
  const updated = await storage.updateUser(authenticatedUser.id, {
    licenseType: parsed.data.licenseType,
    licenseNumber: parsed.data.licenseNumber || "",
    licenseState: parsed.data.licenseState || "",
    acceptedAriTermsAt: Date.now(),
  } as any);
  if (!updated) { res.status(404).json({ message: "User not found." }); return; }
  const { password: _, ...safe } = updated;
  res.json({ user: safe });
  return;
});

// --- Status endpoint for the Ari frontend. Sign-in is currently optional;
// when no session exists we fall back to the seeded clinician (u1) so the
// page renders without redirecting to the login screen.
router.get("/me", async (req, res) => {
  const authenticatedUser = await resolveAuthenticatedUser(req);
  if (!authenticatedUser) {
    res.status(401).json({ message: "Sign in required." });
    return;
  }
  const user = await storage.getUser(authenticatedUser.id);
  if (!user) { res.status(404).json({ message: "User not found." }); return; }
  const { password: _, ...safe } = user;
  res.json({
    user: safe,
    onboarded: Boolean((user as any).licenseType && (user as any).acceptedAriTermsAt),
    sessionStartedAt: Date.now(),
    guest: false,
  });
  return;
});

// --- Admin memory list. Locked behind ARI_MEMORY_ADMIN_USERS allowlist
// (comma-separated user ids). When unset, this endpoint is hard-disabled so
// that an in-memory store is never enumerable to ordinary clinicians.
router.get("/memory", requireAriClinician, async (req, res) => {
  const allowlist = (process.env.ARI_MEMORY_ADMIN_USERS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const userId = (req as any).ariClinician?.userId;
  if (allowlist.length === 0 || !userId || !allowlist.includes(userId)) {
    res
      .status(403)
      .json({ message: "Memory inspection requires an admin allowlist entry." });
    return;
  }
  const topic = typeof req.query.topic === "string" ? req.query.topic : undefined;
  const store = getMemoryStore();
  const entries = await store.listAll(topic);
  res.json({ writable: store.isWritable(), entries });
});

// --- File upload (mounted as a sub-router so multer middleware is scoped).
router.use("/", ariUploadRouter);
router.use("/", ariVoiceRouter);

// --- What the chat window needs to describe a turn before it is sent: the
// clinician's connected systems and which optional lanes are switched on.
router.get("/context", requireAriClinician, async (req, res) => {
  const userId = (req as any).ariClinician?.userId as string | undefined;
  const owner = userId ? (await storage.getUser(userId))?.username : undefined;
  const connected = owner ? await mcpServersForOwner(owner, req) : { servers: [], names: [] };
  const agent = await getAriAgentConfig();
  res.json({
    connected: connected.names,
    quickTake: quickTakeEnabled(),
    guidelineSearch: webToolsEnabled(),
    promptSource: agent.sections ? "console" : "bundled",
    agentVersion: agent.version,
  });
});

/** Open a Server-Sent Events response and return the sink the harness writes to. */
function openEventStream(req: any, res: any): { sink: TurnSink; abort: AbortController; isGone: () => boolean; end: () => void } {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  const abort = new AbortController();
  let gone = false;
  let ended = false;
  res.on("close", () => {
    if (ended) return;
    gone = true;
    abort.abort();
  });
  // Proxies drop a quiet connection; a comment line every 15 seconds keeps a
  // long retrieval or a background review open.
  const heartbeat = setInterval(() => {
    if (!gone && !ended) res.write(": keep-alive\n\n");
  }, 15000);

  const sink: TurnSink = {
    text(delta) {
      if (gone || ended || !delta) return;
      for (const line of delta.split("\n")) res.write(`data: ${line}\n`);
      res.write("\n");
    },
    event(name, data) {
      if (gone || ended) return;
      res.write(`event: ${name}\n`);
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    },
  };
  return {
    sink,
    abort,
    isGone: () => gone,
    end: () => {
      if (ended) return;
      clearInterval(heartbeat);
      if (!gone) res.end();
      ended = true;
    },
  };
}

function upstreamMessage(err: any): string {
  return typeof err?.status === "number"
    ? `Ari upstream error (status ${err.status}).`
    : "Ari is temporarily unavailable. Please try again.";
}

// --- Main chat endpoint (streaming SSE).
router.post("/chat", requireAriClinician, async (req, res) => {
  const startedAt = Date.now();
  const clinician = (req as any).ariClinician as
    | { userId: string; licenseType: string }
    | undefined;
  const userId = clinician?.userId || "unknown";
  const licenseType = clinician?.licenseType || "OTHER";

  // Pre-Zod check on capability so we can return the exact rejection prose,
  // instead of a generic Zod enum error.
  const rawCapability = (req.body as any)?.capability;
  if (typeof rawCapability === "string" && !isActiveCapability(rawCapability)) {
    auditFail({ userId, licenseType, mode: "ari", capability: rawCapability, query: "", attachmentCount: 0, startedAt, errorCode: "capability_rejected" });
    res.status(400).json({ message: CAPABILITY_REJECTION_MESSAGE });
    return;
  }

  const parsed = AriRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    auditFail({ userId, licenseType, mode: "ari", capability: rawCapability || "unknown", query: "", attachmentCount: 0, startedAt, errorCode: "schema_invalid" });
    res.status(400).json({
      message: "Invalid Ari request body",
      issues: (parsed.error as ZodError).flatten(),
    });
    return;
  }
  const { mode, capability: rawCap, query, attachments } = parsed.data;
  const capability = rawCap ?? null;
  const attachmentCount = attachments?.length || 0;

  // PHI guard at request time. Reject obvious identifiers before reaching Anthropic.
  const phi = detectPhi(query);
  if (!phi.ok) {
    auditFail({ userId, licenseType, mode, capability: capability ?? "auto", query, attachmentCount, startedAt, errorCode: "phi_blocked" });
    res.status(422).json({
      message: PHI_REJECTION_MESSAGE,
      matchedPatterns: phi.matchedPatterns,
    });
    return;
  }

  const owner = (await storage.getUser(userId))?.username;
  const stream = openEventStream(req, res);
  let auditCapability: string = capability ?? "auto";
  try {
    const turn = await runChatTurn(
      {
        req,
        owner,
        licenseType,
        mode,
        capability,
        additional: parsed.data.additionalCapabilities,
        product: parsed.data.product || "aribots",
        query,
        contentBlocks: attachmentBlocks(attachments),
        history: normaliseHistory(parsed.data.history),
        protocol: parsed.data.clientProtocol === 2 ? 2 : 1,
        signal: stream.abort.signal,
      },
      stream.sink,
    );
    auditCapability = capability ?? turn.plan.capabilities[0] ?? "auto";
    stream.sink.event(
      "done",
      parsed.data.includeStats
        ? {
            stats: {
              lane: turn.lane,
              capability: turn.plan.capabilities[0] ?? null,
              verified: laneStats(turn.result),
              quick: turn.quick ? laneStats(turn.quick) : null,
            },
          }
        : {},
    );
    stream.end();

    ariAudit.write({
      userId,
      licenseType,
      mode,
      capability: auditCapability,
      query,
      attachmentCount,
      latencyMs: Date.now() - startedAt,
      success: true,
    });

    // Memory write hook, fire-and-forget. Skipped in ER mode, when no
    // capability was chosen (memory is keyed per capability), and when the
    // memory store is not writable.
    if (mode !== "er" && capability) {
      const store = getMemoryStore();
      if (store.isWritable()) {
        runMemoryExtraction({ query, assistantText: turn.text, capability, userId }).catch((err) => {
          console.warn("[ari/memory] extraction failed:", err?.message || err);
        });
      }
    }
  } catch (err: any) {
    if (stream.isGone()) {
      stream.end();
      return;
    }
    console.error("[ari] stream error:", err?.status || "", err?.message || err);
    stream.sink.event("error", { message: upstreamMessage(err) });
    stream.end();
    auditFail({
      userId,
      licenseType,
      mode,
      capability: auditCapability,
      query,
      attachmentCount,
      startedAt,
      errorCode: typeof err?.status === "number" ? `upstream_${err.status}` : "stream_error",
    });
  }
});

// --- Background review (streaming SSE). The clinician keeps chatting while
// this runs; the client holds the connection and stores the finished report.
router.post("/review", requireAriClinician, async (req, res) => {
  const startedAt = Date.now();
  const clinician = (req as any).ariClinician as
    | { userId: string; licenseType: string }
    | undefined;
  const userId = clinician?.userId || "unknown";
  const licenseType = clinician?.licenseType || "OTHER";

  const parsed = AriReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      message: "Invalid review request",
      issues: (parsed.error as ZodError).flatten(),
    });
    return;
  }
  const { kind, title, brief } = parsed.data;
  const auditCapability = `review:${kind}`;

  const phi = detectPhi(`${title}\n${brief}`);
  if (!phi.ok) {
    auditFail({ userId, licenseType, mode: "ari", capability: auditCapability, query: brief, attachmentCount: 0, startedAt, errorCode: "phi_blocked" });
    res.status(422).json({ message: PHI_REJECTION_MESSAGE, matchedPatterns: phi.matchedPatterns });
    return;
  }

  const owner = (await storage.getUser(userId))?.username;
  const stream = openEventStream(req, res);
  try {
    await runReview(
      {
        req,
        owner,
        licenseType,
        kind,
        title,
        brief,
        capability: parsed.data.capability ?? null,
        product: parsed.data.product || "aribots",
        history: normaliseHistory(parsed.data.history),
        signal: stream.abort.signal,
      },
      stream.sink,
    );
    stream.sink.event("done", {});
    stream.end();
    ariAudit.write({
      userId,
      licenseType,
      mode: "ari",
      capability: auditCapability,
      query: brief,
      attachmentCount: 0,
      latencyMs: Date.now() - startedAt,
      success: true,
    });
  } catch (err: any) {
    if (stream.isGone()) {
      stream.end();
      return;
    }
    console.error("[ari] review error:", err?.status || "", err?.message || err);
    stream.sink.event("error", { message: upstreamMessage(err) });
    stream.end();
    auditFail({
      userId,
      licenseType,
      mode: "ari",
      capability: auditCapability,
      query: brief,
      attachmentCount: 0,
      startedAt,
      errorCode: typeof err?.status === "number" ? `upstream_${err.status}` : "stream_error",
    });
  }
});

function auditFail(opts: {
  userId: string;
  licenseType: string;
  mode: "ari" | "er";
  capability: string;
  query: string;
  attachmentCount: number;
  startedAt: number;
  errorCode: string;
}) {
  ariAudit.write({
    userId: opts.userId,
    licenseType: opts.licenseType,
    mode: opts.mode,
    capability: opts.capability,
    query: opts.query,
    attachmentCount: opts.attachmentCount,
    latencyMs: Date.now() - opts.startedAt,
    success: false,
    errorCode: opts.errorCode,
  });
}

/**
 * Persist memory entries directly from parsed `ari_claim` blocks where
 * `verified === true`. Memory content is the claim's own statement plus the
 * citations array — no freeform model extraction over the full assistant
 * response, which previously could persist unverified content.
 *
 * Topic is the request capability; slug is a hash of the claim text so
 * repeated identical verified claims dedupe naturally.
 */
async function runMemoryExtraction(opts: {
  query: string;
  assistantText: string;
  capability: string;
  userId: string;
}) {
  const blocks = parseAriStream(opts.assistantText);
  const verifiedClaims = blocks.filter(
    (b) => (b as any).kind === "claim" && (b as any).verified === true
  );
  if (verifiedClaims.length === 0) return;

  const store = getMemoryStore();
  for (const claim of verifiedClaims) {
    const data = (claim as any).data || claim;
    const statement: string =
      typeof data.statement === "string"
        ? data.statement
        : typeof data.text === "string"
          ? data.text
          : "";
    if (!statement || statement.length < 8) continue;
    const citations: any[] = Array.isArray(data.citations) ? data.citations : [];
    const slug = sha1Slug(statement);
    const md = renderClaimMarkdown(statement, citations);
    try {
      await store.appendOrCreate(opts.capability, slug, md, {
        capability: opts.capability,
        clinicianId: opts.userId,
        verified: true,
        sourceCount: citations.length,
      });
    } catch (err: any) {
      console.warn("[ari/memory] write failed:", err?.message || err);
    }
  }
}

function renderClaimMarkdown(statement: string, citations: any[]): string {
  const lines = [`**Verified claim:** ${statement}`];
  if (citations.length > 0) {
    lines.push("", "Sources:");
    for (const c of citations) {
      const title = c?.title || c?.source || "(untitled source)";
      const url = c?.url ? ` — ${c.url}` : "";
      lines.push(`- ${title}${url}`);
    }
  }
  return lines.join("\n");
}

function sha1Slug(text: string): string {
  // sha-1 truncated to 16 hex chars is plenty for slug uniqueness.
  // crypto is available in node — import lazily to avoid top-level churn.
  const crypto = require("crypto") as typeof import("crypto");
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 16);
}

export default router;
