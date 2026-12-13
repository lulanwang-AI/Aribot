import type { Request, Response } from "express";
import { getConnector } from "./catalog";
import { verifyGatewayToken } from "./crypto";
import { deidentifyFhir } from "./deidentify";
import { fhirGet } from "./fhir";
import { ConnectorError } from "./net";
import { accessTokenFor } from "./service";
import { getConnection, recordEvent, type ConnectionRow } from "./store";

/**
 * A minimal Model Context Protocol server (Streamable HTTP, JSON responses)
 * that wraps one FHIR-backed connection. Ari's model provider calls it with a
 * short-lived signed token minted per chat request. Every result passes
 * through deidentifyFhir, and searches by name, birth date, identifier or
 * contact details are refused, so identifiers neither leave nor enter.
 */
export const FHIR_METHODS = new Set(["fhir_token", "smart_launch", "smart_backend"]);

const RESOURCE_TYPES = [
  "Patient",
  "Observation",
  "Condition",
  "MedicationRequest",
  "MedicationAdministration",
  "MedicationStatement",
  "AllergyIntolerance",
  "DiagnosticReport",
  "Specimen",
  "Encounter",
  "Procedure",
  "Immunization",
  "ServiceRequest",
  "CarePlan",
] as const;

const BLOCKED_PARAMS = /^(name|given|family|phonetic|birthdate|identifier|telecom|phone|email|address.*|_content|_text)(:.*)?$/i;
const PARAM_NAME = /^[_a-zA-Z][\w:.-]{0,60}$/;
const ID = /^[A-Za-z0-9\-.]{1,64}$/;

const TOOLS = [
  {
    name: "fhir_capabilities",
    description: "Describe the connected FHIR server: software, FHIR version and which resource types it supports.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "fhir_search",
    description:
      "Search one FHIR resource type on the connected clinical system. Results are de-identified: names, identifiers, contact details and birth dates are removed, and patients are referenced by opaque id. Use clinical parameters such as patient (an id), code, category, status, date or _sort. Searching by name, birth date, identifier or contact details is not allowed.",
    inputSchema: {
      type: "object",
      properties: {
        resourceType: { type: "string", enum: RESOURCE_TYPES },
        params: { type: "object", additionalProperties: { type: "string" }, description: "FHIR search parameters, for example {\"patient\": \"123\", \"category\": \"laboratory\", \"_sort\": \"-date\"}." },
        count: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      required: ["resourceType"],
      additionalProperties: false,
    },
  },
  {
    name: "fhir_read",
    description: "Read one FHIR resource by type and id from the connected clinical system. The result is de-identified.",
    inputSchema: {
      type: "object",
      properties: { resourceType: { type: "string", enum: RESOURCE_TYPES }, id: { type: "string" } },
      required: ["resourceType", "id"],
      additionalProperties: false,
    },
  },
];

function text(value: unknown, isError = false) {
  return { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }], isError };
}

async function callTool(row: ConnectionRow, name: string, args: any) {
  const cfg = row.config as Record<string, any>;
  const token = await accessTokenFor(row);
  if (name === "fhir_capabilities") {
    const connector = getConnector(row.connectorId);
    return text({ system: connector?.name ?? row.connectorId, ...(cfg.server ?? {}) });
  }
  const type = String(args?.resourceType || "");
  if (!(RESOURCE_TYPES as readonly string[]).includes(type)) return text(`Resource type must be one of: ${RESOURCE_TYPES.join(", ")}.`, true);
  if (name === "fhir_read") {
    const id = String(args?.id || "");
    if (!ID.test(id)) return text("That is not a valid FHIR id.", true);
    const res = await fhirGet(cfg.fhirBaseUrl, `${type}/${encodeURIComponent(id)}`, token);
    recordEvent(row, "gateway_read", res.ok, { resourceType: type, status: res.status });
    if (!res.ok) return text(`The FHIR server answered ${res.status}.`, true);
    return text(deidentifyFhir(res.json()));
  }
  if (name === "fhir_search") {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries((args?.params ?? {}) as Record<string, unknown>)) {
      if (!PARAM_NAME.test(k)) return text(`Invalid search parameter: ${k}`, true);
      if (BLOCKED_PARAMS.test(k)) return text(`Searching by ${k} is not allowed. Use clinical parameters and patient ids.`, true);
      qs.append(k, String(v).slice(0, 200));
    }
    qs.set("_count", String(Math.min(50, Math.max(1, Number(args?.count) || 20))));
    const res = await fhirGet(cfg.fhirBaseUrl, `${type}?${qs.toString()}`, token);
    recordEvent(row, "gateway_search", res.ok, { resourceType: type, status: res.status });
    if (!res.ok) return text(`The FHIR server answered ${res.status}.`, true);
    return text(deidentifyFhir(res.json()));
  }
  return text(`Unknown tool: ${name}`, true);
}

export async function handleGateway(req: Request, res: Response) {
  const connectionId = String(req.params.connectionId || "");
  const bearer = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const claims = bearer ? verifyGatewayToken(bearer, connectionId) : null;
  if (!claims) {
    res.status(401).json({ jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } });
    return;
  }
  if (req.method !== "POST") {
    res.status(405).set("Allow", "POST").end();
    return;
  }
  const row = await getConnection(claims.owner, connectionId);
  if (!row || row.status !== "connected" || !row.ariEnabled || !FHIR_METHODS.has(row.method)) {
    res.status(404).json({ jsonrpc: "2.0", id: null, error: { code: -32002, message: "Connection unavailable" } });
    return;
  }
  const msg = req.body as { jsonrpc?: string; id?: string | number; method?: string; params?: any };
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    res.status(400).json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid request" } });
    return;
  }
  if (msg.id === undefined) {
    res.status(202).end();
    return;
  }
  const reply = (result: unknown) => res.json({ jsonrpc: "2.0", id: msg.id, result });
  switch (msg.method) {
    case "initialize":
      return reply({
        protocolVersion: typeof msg.params?.protocolVersion === "string" ? msg.params.protocolVersion : "2025-06-18",
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: `aribots-${row.connectorId}`, version: "1.0.0" },
        instructions: "Read-only, de-identified access to the clinician's connected clinical system.",
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({ tools: TOOLS });
    case "tools/call":
      try {
        return reply(await callTool(row, String(msg.params?.name || ""), msg.params?.arguments ?? {}));
      } catch (err) {
        const message = err instanceof ConnectorError ? err.message : "The clinical system could not be reached.";
        return reply(text(message, true));
      }
    default:
      res.json({ jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "Method not found" } });
      return;
  }
}
