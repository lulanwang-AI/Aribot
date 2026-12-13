import dns from "dns/promises";
import net from "net";

/**
 * Outbound requests to user-supplied endpoints (FHIR servers, MCP servers,
 * vendor APIs). Every URL must be https and resolve only to public addresses,
 * so a connection cannot be pointed at the platform's own network. Set
 * CONNECTORS_ALLOW_PRIVATE_URLS=1 for local development against a sandbox
 * running on localhost.
 */
const MAX_BYTES = 4 * 1024 * 1024;

export class ConnectorError extends Error {
  constructor(message: string, public status = 400, public code = "connector_error") {
    super(message);
  }
}

function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 || a === 127 || a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v.startsWith("::ffff:")) return isPrivateAddress(v.slice(7));
  return v === "::1" || v === "::" || v.startsWith("fc") || v.startsWith("fd") || v.startsWith("fe80");
}

const allowPrivate = () => process.env.CONNECTORS_ALLOW_PRIVATE_URLS === "1";

export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ConnectorError("That address is not a valid URL.");
  }
  if (allowPrivate() && (url.protocol === "http:" || url.protocol === "https:")) return url;
  if (url.protocol !== "https:") throw new ConnectorError("Connections must use an https:// address.");
  if (url.username || url.password) throw new ConnectorError("Put credentials in their own fields, not in the URL.");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = net.isIP(host) ? [host] : (await dns.lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (addresses.length === 0) throw new ConnectorError(`Could not resolve ${url.hostname}.`);
  if (addresses.some(isPrivateAddress)) throw new ConnectorError("That address points to a private network and cannot be used.");
  return url;
}

export interface SafeResponse {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
  json<T = any>(): T;
}

export async function safeFetch(raw: string, init: RequestInit = {}, timeoutMs = 15000): Promise<SafeResponse> {
  const url = await assertPublicUrl(raw);
  let res: Response;
  try {
    res = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
  } catch (err: any) {
    const reason = err?.name === "TimeoutError" ? "timed out" : "could not be reached";
    throw new ConnectorError(`${url.host} ${reason}.`, 502, "upstream_unreachable");
  }
  if (res.status >= 300 && res.status < 400) {
    throw new ConnectorError(`${url.host} answered with a redirect. Use the final address instead.`, 502, "upstream_redirect");
  }
  const reader = res.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        throw new ConnectorError(`${url.host} returned more data than one request may carry.`, 502, "upstream_too_large");
      }
      chunks.push(value);
    }
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return {
    status: res.status,
    ok: res.ok,
    headers: res.headers,
    text,
    json<T>() {
      try {
        return JSON.parse(text) as T;
      } catch {
        throw new ConnectorError(`${url.host} did not return JSON.`, 502, "upstream_not_json");
      }
    },
  };
}
