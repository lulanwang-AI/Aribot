import jwt from "jsonwebtoken";
import { ConnectorError, safeFetch } from "./net";
import { randomToken } from "./crypto";

export interface SmartEndpoints {
  authorizeUrl?: string;
  tokenUrl: string;
}

const trimSlash = (u: string) => u.replace(/\/+$/, "");

/** SMART App Launch discovery: .well-known first, CapabilityStatement security extension second. */
export async function discoverSmart(fhirBaseUrl: string): Promise<SmartEndpoints> {
  const base = trimSlash(fhirBaseUrl);
  try {
    const res = await safeFetch(`${base}/.well-known/smart-configuration`, { headers: { Accept: "application/json" } });
    if (res.ok) {
      const cfg = res.json<{ authorization_endpoint?: string; token_endpoint?: string }>();
      if (cfg.token_endpoint) return { authorizeUrl: cfg.authorization_endpoint, tokenUrl: cfg.token_endpoint };
    }
  } catch (err) {
    if (err instanceof ConnectorError && err.code === "upstream_unreachable") throw err;
  }
  const meta = await safeFetch(`${base}/metadata`, { headers: { Accept: "application/fhir+json" } });
  if (!meta.ok) throw new ConnectorError(`The FHIR server answered ${meta.status} to a capability request.`, 502, "fhir_metadata");
  const cap = meta.json<any>();
  const ext = cap?.rest?.[0]?.security?.extension?.find((e: any) => String(e?.url).includes("oauth-uris"))?.extension ?? [];
  const pick = (name: string) => ext.find((e: any) => e?.url === name)?.valueUri as string | undefined;
  const tokenUrl = pick("token");
  if (!tokenUrl) throw new ConnectorError("This FHIR server does not advertise SMART on FHIR endpoints.", 400, "smart_not_supported");
  return { authorizeUrl: pick("authorize"), tokenUrl };
}

export function buildAuthorizeUrl(opts: {
  authorizeUrl: string;
  clientId: string;
  redirectUri: string;
  scopes: string;
  state: string;
  codeChallenge: string;
  fhirBaseUrl: string;
}) {
  const url = new URL(opts.authorizeUrl);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", opts.clientId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("scope", opts.scopes);
  url.searchParams.set("state", opts.state);
  url.searchParams.set("aud", trimSlash(opts.fhirBaseUrl));
  url.searchParams.set("code_challenge", opts.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  return url.toString();
}

export interface TokenResult {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date | null;
  scope?: string;
  patient?: string;
}

async function postToken(tokenUrl: string, form: Record<string, string>, basic?: { id: string; secret: string }): Promise<TokenResult> {
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" };
  if (basic) headers.Authorization = `Basic ${Buffer.from(`${encodeURIComponent(basic.id)}:${encodeURIComponent(basic.secret)}`).toString("base64")}`;
  const res = await safeFetch(tokenUrl, { method: "POST", headers, body: new URLSearchParams(form).toString() });
  const body = res.text ? (() => { try { return JSON.parse(res.text); } catch { return {}; } })() : {};
  if (!res.ok || !body.access_token) {
    const reason = body.error_description || body.error || `status ${res.status}`;
    throw new ConnectorError(`The authorization server refused the token request (${reason}).`, 502, "token_refused");
  }
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: typeof body.expires_in === "number" ? new Date(Date.now() + body.expires_in * 1000) : null,
    scope: body.scope,
    patient: body.patient,
  };
}

export function exchangeCode(opts: { tokenUrl: string; clientId: string; clientSecret?: string; code: string; redirectUri: string; codeVerifier: string }) {
  const form: Record<string, string> = {
    grant_type: "authorization_code",
    code: opts.code,
    redirect_uri: opts.redirectUri,
    code_verifier: opts.codeVerifier,
  };
  if (!opts.clientSecret) form.client_id = opts.clientId;
  return postToken(opts.tokenUrl, form, opts.clientSecret ? { id: opts.clientId, secret: opts.clientSecret } : undefined);
}

export function refreshAccessToken(opts: { tokenUrl: string; clientId: string; clientSecret?: string; refreshToken: string }) {
  const form: Record<string, string> = { grant_type: "refresh_token", refresh_token: opts.refreshToken };
  if (!opts.clientSecret) form.client_id = opts.clientId;
  return postToken(opts.tokenUrl, form, opts.clientSecret ? { id: opts.clientId, secret: opts.clientSecret } : undefined);
}

/** SMART Backend Services: client_credentials with a private_key_jwt assertion. */
export function backendServicesToken(opts: { tokenUrl: string; clientId: string; privateKey: string; keyId?: string; algorithm?: string; scopes: string }) {
  const alg = (opts.algorithm || "RS384").toUpperCase();
  if (alg !== "RS384" && alg !== "ES384") throw new ConnectorError("SMART Backend Services requires RS384 or ES384 keys.");
  let assertion: string;
  try {
    assertion = jwt.sign({ jti: randomToken(16) }, opts.privateKey, {
      algorithm: alg as jwt.Algorithm,
      issuer: opts.clientId,
      subject: opts.clientId,
      audience: opts.tokenUrl,
      expiresIn: 300,
      ...(opts.keyId ? { keyid: opts.keyId } : {}),
    });
  } catch {
    throw new ConnectorError("The private key could not sign a request. Paste the full PEM key, including its BEGIN and END lines.");
  }
  return postToken(opts.tokenUrl, {
    grant_type: "client_credentials",
    scope: opts.scopes,
    client_assertion_type: "urn:ietf:params:oauth:client-assertion-type:jwt-bearer",
    client_assertion: assertion,
  });
}

export async function fhirGet(fhirBaseUrl: string, path: string, accessToken?: string) {
  const headers: Record<string, string> = { Accept: "application/fhir+json" };
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const res = await safeFetch(`${trimSlash(fhirBaseUrl)}/${path.replace(/^\/+/, "")}`, { headers });
  return res;
}
