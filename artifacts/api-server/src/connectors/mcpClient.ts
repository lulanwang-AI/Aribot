import { ConnectorError, safeFetch } from "./net";

/**
 * Minimal Streamable HTTP MCP client used to verify a remote MCP server
 * before it is offered to Ari: initialize, then list tools. The model
 * provider performs the real tool calls at chat time.
 */
function parseRpc(text: string, contentType: string | null): any {
  if (contentType?.includes("text/event-stream")) {
    const data = text
      .split("\n")
      .filter((l) => l.startsWith("data:"))
      .map((l) => l.slice(5).trim())
      .filter(Boolean);
    for (const d of data) {
      try {
        const msg = JSON.parse(d);
        if (msg && (msg.result || msg.error)) return msg;
      } catch {
        // keep looking
      }
    }
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

export async function probeMcpServer(url: string, token?: string): Promise<{ serverName?: string; tools: string[] }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const init = await safeFetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "aribots-connector-check", version: "1.0.0" } },
    }),
  });
  if (init.status === 401 || init.status === 403) throw new ConnectorError("The MCP server rejected the token.", 400, "mcp_unauthorized");
  if (!init.ok) throw new ConnectorError(`The MCP server answered ${init.status} to initialize.`, 502, "mcp_initialize");
  const initMsg = parseRpc(init.text, init.headers.get("content-type"));
  if (initMsg.error || !initMsg.result) throw new ConnectorError("The address did not respond like an MCP server.", 400, "mcp_not_mcp");
  const session = init.headers.get("mcp-session-id");
  if (session) headers["Mcp-Session-Id"] = session;
  if (initMsg.result.protocolVersion) headers["MCP-Protocol-Version"] = initMsg.result.protocolVersion;
  await safeFetch(url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }) }).catch(() => undefined);
  const list = await safeFetch(url, { method: "POST", headers, body: JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }) });
  const listMsg = parseRpc(list.text, list.headers.get("content-type"));
  const tools: string[] = Array.isArray(listMsg?.result?.tools) ? listMsg.result.tools.map((t: any) => String(t.name)).slice(0, 50) : [];
  return { serverName: initMsg.result.serverInfo?.name, tools };
}
