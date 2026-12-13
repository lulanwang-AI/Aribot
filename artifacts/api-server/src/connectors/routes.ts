import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { CONNECTORS, getConnector } from "./catalog";
import { randomToken, safeEqual, sha256Hex } from "./crypto";
import { handleGateway } from "./gateway";
import { ConnectorError } from "./net";
import { completeAuthorization, createConnection, startAuthorization, testConnection } from "./service";
import {
  deleteConnection,
  getConnection,
  getConnectionById,
  listConnections,
  listEvents,
  recordEvent,
  secretsOf,
  updateConnection,
  type ConnectionRow,
} from "./store";
import { publicOrigin } from "./ari";
import { logger } from "../lib/logger";

function origin(req: Request): string {
  return publicOrigin(req) || `${req.protocol}://${req.get("host")}`;
}

const callbackUrl = (req: Request) => `${origin(req)}/api/connectors/oauth/callback`;
const webhookUrl = (req: Request, id: string) => `${origin(req)}/api/connectors/hooks/${id}`;

function ownerOf(req: Request): string {
  const user = req.user as { username?: string; id?: string } | undefined;
  const owner = user?.username || user?.id;
  if (!owner) throw new ConnectorError("Sign-in required.", 401);
  return owner;
}

function serialize(req: Request, row: ConnectionRow) {
  const secrets = secretsOf(row);
  const { authorizeUrl: _a, ...config } = row.config as Record<string, unknown>;
  return {
    id: row.id,
    connectorId: row.connectorId,
    method: row.method,
    label: row.label,
    status: row.status,
    ariEnabled: row.ariEnabled,
    config,
    storedSecrets: Object.keys(secrets).filter((k) => k !== "webhookSecret" && (secrets as Record<string, string>)[k]),
    webhookUrl: webhookUrl(req, row.id),
    tokenExpiresAt: row.tokenExpiresAt,
    lastCheckedAt: row.lastCheckedAt,
    lastError: row.lastError,
    createdAt: row.createdAt,
  };
}

function fail(res: Response, err: unknown) {
  if (err instanceof ConnectorError) {
    res.status(err.status).json({ message: err.message, code: err.code });
    return;
  }
  logger.error({ err }, "connector route failed");
  res.status(500).json({ message: "Something went wrong with this connection." });
}

const createSchema = z.object({
  connectorId: z.string().min(1).max(64),
  method: z.enum(["smart_launch", "smart_backend", "fhir_token", "api_key", "client_credentials", "mcp"]),
  label: z.string().max(80).optional(),
  values: z.record(z.string(), z.string().max(16000)).default({}),
  ariEnabled: z.boolean().optional(),
  consent: z.boolean(),
});

/** Signed-in routes: mounted after the web API auth gate. */
export const connectorRouter = Router();

connectorRouter.get("/catalog", (req, res) => {
  res.json({ connectors: CONNECTORS, callbackUrl: callbackUrl(req) });
});

connectorRouter.get("/connections", async (req, res) => {
  try {
    const rows = await listConnections(ownerOf(req));
    res.json({ connections: rows.map((r) => serialize(req, r)) });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.post("/connections", async (req, res) => {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ message: "Invalid connection request." });
    return;
  }
  try {
    const owner = ownerOf(req);
    const { connection, authorizeUrl } = await createConnection(owner, parsed.data, callbackUrl(req));
    const secrets = secretsOf(connection);
    res.status(201).json({
      connection: serialize(req, connection),
      authorizeUrl,
      // Shown once. Rotate to see a new one.
      webhookSecret: secrets.webhookSecret,
    });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.patch("/connections/:id", async (req, res) => {
  const body = z.object({ label: z.string().min(1).max(80).optional(), ariEnabled: z.boolean().optional() }).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ message: "Invalid update." });
    return;
  }
  try {
    const row = await getConnection(ownerOf(req), req.params.id);
    if (!row) throw new ConnectorError("Connection not found.", 404);
    const updated = await updateConnection(row.id, body.data);
    recordEvent(row, "updated", true, body.data);
    res.json({ connection: serialize(req, updated) });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.post("/connections/:id/test", async (req, res) => {
  try {
    const row = await getConnection(ownerOf(req), req.params.id);
    if (!row) throw new ConnectorError("Connection not found.", 404);
    const result = await testConnection(row);
    const fresh = await getConnection(row.owner, row.id);
    res.json({ ...result, connection: serialize(req, fresh!) });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.post("/connections/:id/authorize", async (req, res) => {
  try {
    const row = await getConnection(ownerOf(req), req.params.id);
    if (!row) throw new ConnectorError("Connection not found.", 404);
    if (row.method !== "smart_launch") throw new ConnectorError("This connection does not use sign-in.");
    res.json({ authorizeUrl: await startAuthorization(row, callbackUrl(req)) });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.post("/connections/:id/webhook-secret", async (req, res) => {
  try {
    const row = await getConnection(ownerOf(req), req.params.id);
    if (!row) throw new ConnectorError("Connection not found.", 404);
    const webhookSecret = randomToken(24);
    await updateConnection(row.id, { secrets: { ...secretsOf(row), webhookSecret } });
    recordEvent(row, "webhook_secret_rotated", true);
    res.json({ webhookSecret, webhookUrl: webhookUrl(req, row.id) });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.get("/connections/:id/events", async (req, res) => {
  try {
    const owner = ownerOf(req);
    const row = await getConnection(owner, req.params.id);
    if (!row) throw new ConnectorError("Connection not found.", 404);
    res.json({ events: await listEvents(owner, row.id) });
  } catch (err) {
    fail(res, err);
  }
});

connectorRouter.delete("/connections/:id", async (req, res) => {
  try {
    const owner = ownerOf(req);
    const row = await getConnection(owner, req.params.id);
    if (!row) throw new ConnectorError("Connection not found.", 404);
    await deleteConnection(owner, row.id);
    recordEvent(row, "disconnected", true);
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
});

/**
 * Public routes: the OAuth callback (identified by its one-time state), the
 * webhook receiver (identified by the connection's secret) and the MCP
 * gateway (identified by a signed, short-lived token). Mounted before the
 * web API auth gate.
 */
export const connectorPublicRouter = Router();

connectorPublicRouter.get("/oauth/callback", async (req, res) => {
  const state = String(req.query.state || "");
  const code = String(req.query.code || "");
  const back = (params: Record<string, string>) => `/connections?${new URLSearchParams(params).toString()}`;
  if (req.query.error) {
    res.redirect(back({ error: String(req.query.error_description || req.query.error).slice(0, 200) }));
    return;
  }
  if (!state || !code) {
    res.redirect(back({ error: "The sign-in response was incomplete." }));
    return;
  }
  try {
    const row = await completeAuthorization(state, code);
    res.redirect(back({ connected: row.id }));
  } catch (err) {
    res.redirect(back({ error: err instanceof ConnectorError ? err.message : "Sign-in could not be completed." }));
  }
});

connectorPublicRouter.post("/hooks/:connectionId", async (req, res) => {
  const row = await getConnectionById(String(req.params.connectionId)).catch(() => undefined);
  const raw: Buffer = (req as any).rawBody ?? Buffer.from(JSON.stringify(req.body ?? {}));
  const secret = row ? secretsOf(row).webhookSecret : undefined;
  const signature = String(req.headers["x-aribots-signature"] || "");
  const token = String(req.headers["x-webhook-token"] || req.query.token || "");
  const verified =
    !!secret &&
    ((signature.startsWith("sha256=") &&
      safeEqual(signature.slice(7), (await import("crypto")).createHmac("sha256", secret).update(raw).digest("hex"))) ||
      (!!token && safeEqual(token, secret)));
  if (!row || !verified) {
    res.status(401).json({ message: "Unverified webhook." });
    return;
  }
  const body = (req.body ?? {}) as Record<string, any>;
  const eventType = String(body.type || body.event || body.eventType || body.event_type || req.headers["x-event-type"] || body.resourceType || "unknown").slice(0, 80);
  recordEvent(row, "webhook", true, {
    eventType,
    resourceType: typeof body.resourceType === "string" ? body.resourceType : undefined,
    bytes: raw.length,
    sha256: sha256Hex(raw),
  });
  res.status(202).json({ received: true });
});

connectorPublicRouter.all("/gateway/:connectionId/mcp", (req, res) => {
  handleGateway(req, res).catch((err) => {
    logger.error({ err }, "connector gateway failed");
    if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Internal error" } });
  });
});

export { getConnector };
