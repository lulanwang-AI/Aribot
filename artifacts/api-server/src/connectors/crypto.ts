import crypto from "crypto";

/**
 * Secret sealing for connector credentials and signing for gateway tokens.
 *
 * The key comes from CONNECTOR_ENCRYPTION_KEY when set. Otherwise it is
 * derived from SESSION_SECRET with HKDF under a separate label, so the session
 * secret itself is never used directly as an encryption key. Production
 * already refuses to start without SESSION_SECRET.
 */
function rootKey(label: string): Buffer {
  const explicit = (process.env.CONNECTOR_ENCRYPTION_KEY || "").trim();
  const base = explicit || process.env.SESSION_SECRET || "aribots-connectors-dev-only-secret";
  return Buffer.from(crypto.hkdfSync("sha256", Buffer.from(base), Buffer.from("aribots-connectors"), Buffer.from(label), 32));
}

let sealKey: Buffer | null = null;
let signKey: Buffer | null = null;
const keys = () => {
  sealKey ??= rootKey("seal-v1");
  signKey ??= rootKey("sign-v1");
  return { sealKey, signKey };
};

export function seal(value: Record<string, unknown>): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", keys().sealKey, iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

export function unseal<T = Record<string, string>>(sealed: string | null | undefined): T {
  if (!sealed) return {} as T;
  const [version, iv, tag, data] = sealed.split(".");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unrecognized sealed secret format");
  const decipher = crypto.createDecipheriv("aes-256-gcm", keys().sealKey, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  const out = Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]);
  return JSON.parse(out.toString("utf8")) as T;
}

/** Short-lived bearer token Ari's model provider presents to the MCP gateway. */
export function signGatewayToken(connectionId: string, owner: string, ttlSeconds = 15 * 60): string {
  const body = Buffer.from(JSON.stringify({ c: connectionId, o: owner, e: Math.floor(Date.now() / 1000) + ttlSeconds })).toString("base64url");
  const sig = crypto.createHmac("sha256", keys().signKey).update(body).digest("base64url");
  return `agw1.${body}.${sig}`;
}

export function verifyGatewayToken(token: string, connectionId: string): { owner: string } | null {
  const [prefix, body, sig] = token.split(".");
  if (prefix !== "agw1" || !body || !sig) return null;
  const expected = crypto.createHmac("sha256", keys().signKey).update(body).digest();
  const given = Buffer.from(sig, "base64url");
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as { c: string; o: string; e: number };
    if (parsed.c !== connectionId || parsed.e < Math.floor(Date.now() / 1000)) return null;
    return { owner: parsed.o };
  } catch {
    return null;
  }
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export function pkcePair() {
  const verifier = randomToken(48);
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function sha256Hex(data: string | Buffer): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}
