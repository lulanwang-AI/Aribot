import { getConnector, type ConnectMethod, type ConnectorDef, type MethodKind } from "./catalog";
import { pkcePair, randomToken } from "./crypto";
import { backendServicesToken, buildAuthorizeUrl, discoverSmart, exchangeCode, fhirGet, refreshAccessToken } from "./fhir";
import { probeMcpServer } from "./mcpClient";
import { ConnectorError, assertPublicUrl, safeFetch } from "./net";
import {
  consumeOauthState,
  getConnection,
  insertConnection,
  recordEvent,
  saveOauthState,
  secretsOf,
  updateConnection,
  type ConnectionRow,
  type ConnectionSecrets,
} from "./store";

export interface ConnectInput {
  connectorId: string;
  method: MethodKind;
  label?: string;
  values: Record<string, string>;
  ariEnabled?: boolean;
  /** The clinician confirmed they are authorized to connect this system. */
  consent: boolean;
}

const CONFIG_KEYS = ["fhirBaseUrl", "clientId", "scopes", "keyId", "algorithm", "baseUrl", "tokenUrl", "mcpUrl"] as const;

function resolveMethod(connector: ConnectorDef, kind: string): ConnectMethod {
  const method = connector.methods.find((m) => m.kind === kind);
  if (!method) throw new ConnectorError(`${connector.name} does not support that connection method.`);
  return method;
}

function collect(method: ConnectMethod, values: Record<string, string>) {
  const config: Record<string, string> = {};
  const secrets: ConnectionSecrets = {};
  for (const f of method.fields) {
    const raw = (values[f.key] ?? f.default ?? "").toString().trim();
    if (f.required && !raw) throw new ConnectorError(`${f.label} is required.`);
    if (raw.length > 16000) throw new ConnectorError(`${f.label} is too long.`);
    if (!raw) continue;
    if (f.secret) (secrets as Record<string, string>)[f.key] = raw;
    else if ((CONFIG_KEYS as readonly string[]).includes(f.key)) config[f.key] = f.type === "url" ? raw.replace(/\/+$/, "") : raw;
  }
  return { config, secrets };
}

function authHeaders(method: ConnectMethod, token: string): Record<string, string> {
  const api = method.api!;
  return { [api.header || "Authorization"]: `${api.prefix ?? (api.header ? "" : "Bearer ")}${token}`, ...(api.extraHeaders ?? {}) };
}

async function clientCredentialsToken(cfg: Record<string, string>, s: ConnectionSecrets, method: ConnectMethod) {
  const tokenUrl = cfg.tokenUrl || method.api?.tokenUrl;
  if (!tokenUrl || !cfg.clientId || !s.clientSecret) throw new ConnectorError("Token URL, client ID and client secret are required.");
  const form: Record<string, string> = { grant_type: "client_credentials" };
  if (method.api?.scope) form.scope = method.api.scope;
  const res = await safeFetch(tokenUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
      Authorization: `Basic ${Buffer.from(`${encodeURIComponent(cfg.clientId)}:${encodeURIComponent(s.clientSecret)}`).toString("base64")}`,
    },
    body: new URLSearchParams(form).toString(),
  });
  let body: any = {};
  try { body = JSON.parse(res.text); } catch { /* handled below */ }
  if (!res.ok || !body.access_token) throw new ConnectorError(`The vendor refused the client credentials (${body.error_description || body.error || res.status}).`, 400, "token_refused");
  return { accessToken: body.access_token as string, expiresAt: typeof body.expires_in === "number" ? new Date(Date.now() + body.expires_in * 1000) : null };
}

/** One harmless request against a vendor API. Only 401 and 403 count as bad credentials. */
async function apiHealthCheck(method: ConnectMethod, baseUrl: string, token: string) {
  const api = method.api!;
  const res = await safeFetch(`${baseUrl}${api.test.path}`, {
    method: api.test.method,
    headers: { Accept: "application/json", ...(api.test.body ? { "Content-Type": "application/json" } : {}), ...authHeaders(method, token) },
    body: api.test.body,
  });
  if (res.status === 401 || res.status === 403) throw new ConnectorError("The vendor rejected these credentials.", 400, "credentials_rejected");
  return res.ok ? null : `Credentials accepted; the health check returned ${res.status}.`;
}

async function fhirHealthCheck(baseUrl: string, token?: string) {
  const res = await fhirGet(baseUrl, "metadata", token);
  if (res.status === 401 || res.status === 403) throw new ConnectorError("The FHIR server rejected the token.", 400, "credentials_rejected");
  if (!res.ok) throw new ConnectorError(`The FHIR server answered ${res.status} to a capability request.`, 502, "fhir_metadata");
  const cap = res.json<any>();
  if (cap?.resourceType !== "CapabilityStatement") throw new ConnectorError("That address did not return a FHIR CapabilityStatement.", 400, "not_fhir");
  return {
    fhirVersion: String(cap.fhirVersion || ""),
    software: String(cap.software?.name || cap.name || ""),
    resources: (cap.rest?.[0]?.resource ?? []).map((r: any) => String(r.type)).slice(0, 200) as string[],
  };
}

/** Verify credentials for a non-interactive method and return what to store. */
async function verify(method: ConnectMethod, config: Record<string, any>, secrets: ConnectionSecrets) {
  const patch: { config: Record<string, any>; secrets: ConnectionSecrets; tokenExpiresAt: Date | null; warning: string | null } = {
    config: { ...config },
    secrets: { ...secrets },
    tokenExpiresAt: null,
    warning: null,
  };
  switch (method.kind) {
    case "fhir_token": {
      await assertPublicUrl(config.fhirBaseUrl);
      const cap = await fhirHealthCheck(config.fhirBaseUrl, secrets.accessToken);
      patch.config.server = cap;
      break;
    }
    case "smart_backend": {
      const { tokenUrl } = await discoverSmart(config.fhirBaseUrl);
      const tok = await backendServicesToken({
        tokenUrl,
        clientId: config.clientId,
        privateKey: secrets.privateKey || "",
        keyId: config.keyId,
        algorithm: config.algorithm,
        scopes: config.scopes || "system/*.read",
      });
      patch.config.tokenUrl = tokenUrl;
      patch.secrets.accessToken = tok.accessToken;
      patch.tokenExpiresAt = tok.expiresAt;
      patch.config.server = await fhirHealthCheck(config.fhirBaseUrl, tok.accessToken);
      break;
    }
    case "api_key": {
      const base = config.baseUrl || method.api?.baseUrl;
      if (!base || !secrets.apiKey) throw new ConnectorError("An API key is required.");
      await assertPublicUrl(base);
      patch.config.baseUrl = base;
      patch.warning = await apiHealthCheck(method, base, secrets.apiKey);
      break;
    }
    case "client_credentials": {
      const base = config.baseUrl || method.api?.baseUrl;
      if (!base) throw new ConnectorError("An API base URL is required.");
      const tok = await clientCredentialsToken(config, secrets, method);
      patch.secrets.accessToken = tok.accessToken;
      patch.tokenExpiresAt = tok.expiresAt;
      patch.warning = await apiHealthCheck({ ...method, api: { ...method.api!, header: "Authorization", prefix: "Bearer " } }, base, tok.accessToken);
      break;
    }
    case "mcp": {
      const probe = await probeMcpServer(config.mcpUrl, secrets.token);
      patch.config.tools = probe.tools;
      patch.config.serverName = probe.serverName;
      break;
    }
    case "smart_launch":
      break;
  }
  return patch;
}

export async function createConnection(owner: string, input: ConnectInput, callbackUrl: string) {
  if (!input.consent) throw new ConnectorError("Confirm that you are authorized to connect this system on behalf of your organization.");
  const connector = getConnector(input.connectorId);
  if (!connector) throw new ConnectorError("Unknown application.", 404);
  const method = resolveMethod(connector, input.method);
  const { config, secrets } = collect(method, input.values || {});
  secrets.webhookSecret = randomToken(24);
  const label = (input.label || "").trim().slice(0, 80) || connector.name;
  const ariEnabled = input.ariEnabled !== false;

  if (method.kind === "smart_launch") {
    const endpoints = await discoverSmart(config.fhirBaseUrl);
    if (!endpoints.authorizeUrl) throw new ConnectorError("This FHIR server does not advertise an authorization endpoint for sign-in.", 400, "smart_no_authorize");
    const row = await insertConnection({
      owner,
      connectorId: connector.id,
      method: method.kind,
      label,
      status: "pending",
      config: { ...config, authorizeUrl: endpoints.authorizeUrl, tokenUrl: endpoints.tokenUrl },
      secrets,
      ariEnabled,
    });
    recordEvent(row, "connect_started", true, { method: method.kind });
    return { connection: row, authorizeUrl: await startAuthorization(row, callbackUrl) };
  }

  const verified = await verify(method, config, secrets);
  const row = await insertConnection({
    owner,
    connectorId: connector.id,
    method: method.kind,
    label,
    status: "connected",
    config: verified.config,
    secrets: verified.secrets,
    ariEnabled,
  });
  await updateConnection(row.id, { lastCheckedAt: new Date(), lastError: verified.warning, tokenExpiresAt: verified.tokenExpiresAt });
  recordEvent(row, "connected", true, { method: method.kind });
  return { connection: (await getConnection(owner, row.id))!, authorizeUrl: null };
}

export async function startAuthorization(row: ConnectionRow, callbackUrl: string) {
  const cfg = row.config as Record<string, string>;
  const { verifier, challenge } = pkcePair();
  const state = randomToken(24);
  await saveOauthState({ state, owner: row.owner, connectionId: row.id, codeVerifier: verifier, redirectUri: callbackUrl });
  return buildAuthorizeUrl({
    authorizeUrl: cfg.authorizeUrl,
    clientId: cfg.clientId,
    redirectUri: callbackUrl,
    scopes: cfg.scopes || "openid fhirUser offline_access user/*.read",
    state,
    codeChallenge: challenge,
    fhirBaseUrl: cfg.fhirBaseUrl,
  });
}

export async function completeAuthorization(state: string, code: string) {
  const saved = await consumeOauthState(state);
  if (!saved) throw new ConnectorError("This sign-in link has expired. Start the connection again.", 400, "oauth_state");
  const row = await getConnection(saved.owner, saved.connectionId);
  if (!row) throw new ConnectorError("The connection was removed before sign-in finished.", 404);
  const cfg = row.config as Record<string, any>;
  const s = secretsOf(row);
  try {
    const tok = await exchangeCode({
      tokenUrl: cfg.tokenUrl,
      clientId: cfg.clientId,
      clientSecret: s.clientSecret,
      code,
      redirectUri: saved.redirectUri,
      codeVerifier: saved.codeVerifier,
    });
    const server = await fhirHealthCheck(cfg.fhirBaseUrl, tok.accessToken);
    await updateConnection(row.id, {
      status: "connected",
      config: { ...cfg, server, grantedScopes: tok.scope },
      secrets: { ...s, accessToken: tok.accessToken, refreshToken: tok.refreshToken },
      tokenExpiresAt: tok.expiresAt,
      lastCheckedAt: new Date(),
      lastError: null,
    });
    recordEvent(row, "connected", true, { method: row.method });
    return row;
  } catch (err: any) {
    await updateConnection(row.id, { status: "error", lastError: err?.message || "Sign-in failed." });
    recordEvent(row, "connected", false, { code: err?.code });
    throw err;
  }
}

/** A current access token for FHIR-backed connections, refreshing when it is about to expire. */
export async function accessTokenFor(row: ConnectionRow): Promise<string | undefined> {
  const s = secretsOf(row);
  const cfg = row.config as Record<string, any>;
  const fresh = !row.tokenExpiresAt || row.tokenExpiresAt.getTime() > Date.now() + 60_000;
  if (row.method === "fhir_token" || fresh) return s.accessToken;
  let tok: { accessToken: string; refreshToken?: string; expiresAt: Date | null };
  if (row.method === "smart_backend") {
    tok = await backendServicesToken({ tokenUrl: cfg.tokenUrl, clientId: cfg.clientId, privateKey: s.privateKey || "", keyId: cfg.keyId, algorithm: cfg.algorithm, scopes: cfg.scopes || "system/*.read" });
  } else if (row.method === "smart_launch" && s.refreshToken) {
    tok = await refreshAccessToken({ tokenUrl: cfg.tokenUrl, clientId: cfg.clientId, clientSecret: s.clientSecret, refreshToken: s.refreshToken });
  } else {
    await updateConnection(row.id, { status: "error", lastError: "The session expired. Sign in again to reconnect." });
    throw new ConnectorError("The connection's session expired. Reconnect it from Connections.", 401, "token_expired");
  }
  await updateConnection(row.id, { secrets: { ...s, accessToken: tok.accessToken, refreshToken: tok.refreshToken ?? s.refreshToken }, tokenExpiresAt: tok.expiresAt });
  recordEvent(row, "token_refreshed", true);
  return tok.accessToken;
}

export async function testConnection(row: ConnectionRow) {
  const connector = getConnector(row.connectorId);
  if (!connector) throw new ConnectorError("This application is no longer in the catalog.", 410);
  const method = resolveMethod(connector, row.method);
  const cfg = row.config as Record<string, any>;
  const started = Date.now();
  try {
    let warning: string | null = null;
    if (row.method === "smart_launch" || row.method === "smart_backend") {
      if (row.status === "pending") throw new ConnectorError("Finish signing in to this system first.", 400, "pending");
      await fhirHealthCheck(cfg.fhirBaseUrl, await accessTokenFor(row));
    } else {
      const v = await verify(method, cfg, secretsOf(row));
      warning = v.warning;
      await updateConnection(row.id, { config: v.config, secrets: v.secrets, tokenExpiresAt: v.tokenExpiresAt ?? row.tokenExpiresAt });
    }
    await updateConnection(row.id, { status: "connected", lastCheckedAt: new Date(), lastError: warning });
    recordEvent(row, "test", true, { ms: Date.now() - started });
    return { ok: true, warning };
  } catch (err: any) {
    await updateConnection(row.id, { status: "error", lastCheckedAt: new Date(), lastError: err?.message || "Check failed." });
    recordEvent(row, "test", false, { code: err?.code, ms: Date.now() - started });
    throw err;
  }
}
