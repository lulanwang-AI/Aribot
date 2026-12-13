import { and, desc, eq, lt } from "drizzle-orm";
import { connectorConnections, connectorEvents, connectorOauthStates, db } from "@workspace/db";
import { seal, unseal } from "./crypto";
import { logger } from "../lib/logger";

export type ConnectionRow = typeof connectorConnections.$inferSelect;
export type ConnectionStatus = "pending" | "connected" | "error";

export interface ConnectionSecrets {
  clientSecret?: string;
  privateKey?: string;
  accessToken?: string;
  refreshToken?: string;
  apiKey?: string;
  token?: string;
  webhookSecret?: string;
}

export const secretsOf = (row: ConnectionRow) => unseal<ConnectionSecrets>(row.secret);

export async function listConnections(owner: string) {
  return db.select().from(connectorConnections).where(eq(connectorConnections.owner, owner)).orderBy(desc(connectorConnections.createdAt));
}

export async function getConnection(owner: string, id: string) {
  const [row] = await db
    .select()
    .from(connectorConnections)
    .where(and(eq(connectorConnections.id, id), eq(connectorConnections.owner, owner)));
  return row;
}

/** Lookup without an owner, for the webhook receiver which authenticates by secret. */
export async function getConnectionById(id: string) {
  const [row] = await db.select().from(connectorConnections).where(eq(connectorConnections.id, id));
  return row;
}

export async function insertConnection(values: {
  owner: string;
  connectorId: string;
  method: string;
  label: string;
  status: ConnectionStatus;
  config: Record<string, unknown>;
  secrets: ConnectionSecrets;
  ariEnabled: boolean;
}) {
  const [row] = await db
    .insert(connectorConnections)
    .values({
      owner: values.owner,
      connectorId: values.connectorId,
      method: values.method,
      label: values.label,
      status: values.status,
      config: values.config,
      secret: seal(values.secrets as Record<string, unknown>),
      ariEnabled: values.ariEnabled,
    })
    .returning();
  return row;
}

export async function updateConnection(
  id: string,
  patch: Partial<{
    label: string;
    status: ConnectionStatus;
    config: Record<string, unknown>;
    secrets: ConnectionSecrets;
    ariEnabled: boolean;
    tokenExpiresAt: Date | null;
    lastCheckedAt: Date | null;
    lastError: string | null;
  }>,
) {
  const { secrets, ...rest } = patch;
  const [row] = await db
    .update(connectorConnections)
    .set({ ...rest, ...(secrets ? { secret: seal(secrets as Record<string, unknown>) } : {}), updatedAt: new Date() })
    .where(eq(connectorConnections.id, id))
    .returning();
  return row;
}

export async function deleteConnection(owner: string, id: string) {
  await db.delete(connectorConnections).where(and(eq(connectorConnections.id, id), eq(connectorConnections.owner, owner)));
  await db.delete(connectorOauthStates).where(eq(connectorOauthStates.connectionId, id));
}

export async function saveOauthState(v: { state: string; owner: string; connectionId: string; codeVerifier: string; redirectUri: string }) {
  // Opportunistic cleanup of abandoned sign-ins.
  await db.delete(connectorOauthStates).where(lt(connectorOauthStates.createdAt, new Date(Date.now() - 60 * 60 * 1000)));
  await db.insert(connectorOauthStates).values(v);
}

/** Returns the state once and deletes it, so a callback URL cannot be replayed. */
export async function consumeOauthState(state: string) {
  const [row] = await db.delete(connectorOauthStates).where(eq(connectorOauthStates.state, state)).returning();
  if (!row) return undefined;
  if (row.createdAt.getTime() < Date.now() - 15 * 60 * 1000) return undefined;
  return row;
}

export function recordEvent(row: Pick<ConnectionRow, "id" | "owner">, kind: string, ok: boolean, detail?: Record<string, unknown>) {
  db.insert(connectorEvents)
    .values({ connectionId: row.id, owner: row.owner, kind, ok, detail: detail ?? null })
    .catch((err) => logger.warn({ err, kind }, "connector event write failed"));
}

export async function listEvents(owner: string, connectionId: string, limit = 25) {
  return db
    .select()
    .from(connectorEvents)
    .where(and(eq(connectorEvents.connectionId, connectionId), eq(connectorEvents.owner, owner)))
    .orderBy(desc(connectorEvents.createdAt))
    .limit(limit);
}
