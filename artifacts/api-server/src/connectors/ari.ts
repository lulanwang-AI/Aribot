import type { Request } from "express";
import { getConnector } from "./catalog";
import { signGatewayToken } from "./crypto";
import { FHIR_METHODS } from "./gateway";
import { listConnections, secretsOf } from "./store";
import { logger } from "../lib/logger";

export interface UserMcpServer {
  type: "url";
  url: string;
  name: string;
  authorization_token?: string;
}

/**
 * The public origin the model provider can reach. PUBLIC_BASE_URL wins;
 * otherwise the request's forwarded host is used. Only https origins are
 * returned, because a local or plain-http address is unreachable from outside.
 */
export function publicOrigin(req: Request): string | null {
  const configured = (process.env.PUBLIC_BASE_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured.startsWith("https://") ? configured : null;
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (proto !== "https" || !host || /^(localhost|127\.|0\.0\.0\.0)/.test(host)) return null;
  return `https://${host}`;
}

/** The connected systems a clinician has allowed Ari to use, as Messages API MCP servers. */
export async function mcpServersForOwner(owner: string, req: Request): Promise<{ servers: UserMcpServer[]; names: string[] }> {
  let rows;
  try {
    rows = await listConnections(owner);
  } catch (err) {
    logger.warn({ err }, "could not load connector connections for Ari");
    return { servers: [], names: [] };
  }
  const origin = publicOrigin(req);
  const servers: UserMcpServer[] = [];
  const names: string[] = [];
  for (const row of rows) {
    if (row.status !== "connected" || !row.ariEnabled) continue;
    const name = `${row.connectorId}-${row.id.slice(0, 8)}`.replace(/[^a-zA-Z0-9_-]/g, "-");
    const connector = getConnector(row.connectorId);
    if (row.method === "mcp") {
      const cfg = row.config as Record<string, string>;
      const token = secretsOf(row).token;
      servers.push({ type: "url", url: cfg.mcpUrl, name, ...(token ? { authorization_token: token } : {}) });
    } else if (FHIR_METHODS.has(row.method) && origin) {
      servers.push({
        type: "url",
        url: `${origin}/api/connectors/gateway/${row.id}/mcp`,
        name,
        authorization_token: signGatewayToken(row.id, owner),
      });
    } else {
      continue;
    }
    names.push(`${row.label}${connector && connector.name !== row.label ? ` (${connector.name})` : ""}`);
    if (servers.length >= 8) break;
  }
  return { servers, names };
}

export function connectedSystemsAddendum(names: string[]): string {
  if (names.length === 0) return "";
  return (
    "\n\n## Connected clinical systems\n" +
    `The clinician has connected: ${names.join("; ")}. Their tools are available in this turn. ` +
    "Data from EHR and FHIR connections is de-identified before you see it: names, identifiers, contact details and birth dates are removed and patients are referenced by opaque id. " +
    "Never ask the clinician for identifiers to search with. State which connected system each finding came from."
  );
}
